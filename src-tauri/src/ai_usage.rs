use chrono::{DateTime, Local, Utc};
use serde::Serialize;
use serde_json::Value;
use std::collections::HashSet;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const CACHE_TTL: Duration = Duration::from_secs(60);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QuotaWindow {
    pub title: String,
    pub minutes: i64,
    pub used_percent: u8,
    pub left_percent: u8,
    pub resets_text: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveAiQuota {
    pub id: String,
    pub name: String,
    pub windows: Vec<QuotaWindow>,
}

struct CachedQuotas {
    fetched_at: Instant,
    items: Vec<ActiveAiQuota>,
}

fn quota_cache() -> &'static Mutex<Option<CachedQuotas>> {
    static CACHE: OnceLock<Mutex<Option<CachedQuotas>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(None))
}

fn home_dir() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
}

fn make_command(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

fn curl_bin() -> &'static str {
    #[cfg(target_os = "windows")]
    {
        "curl.exe"
    }
    #[cfg(not(target_os = "windows"))]
    {
        "curl"
    }
}

/// Sends an HTTP GET/POST via system `curl`, passing sensitive headers over stdin
/// (`--config -`) so tokens never appear in process arguments.
fn curl_json(
    url: &str,
    method: &str,
    headers: &[(&str, &str)],
    body: Option<&str>,
) -> Option<Value> {
    let mut cmd = make_command(curl_bin());
    cmd.args(["-sS", "--max-time", "8", "-X", method, "--config", "-"]);
    if body.is_some() {
        cmd.args(["-H", "Content-Type: application/json", "-d", "@-"]);
    }
    cmd.arg(url)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());

    // Write config + optional body via a separate temp? No: only pass headers on stdin when no body;
    // when body is present, pass config via --config - and body via separate flag (never contains tokens).
    if let Some(payload) = body {
        let mut c = make_command(curl_bin());
        c.args([
            "-sS",
            "--max-time",
            "8",
            "-X",
            method,
            "--config",
            "-",
            "-H",
            "Content-Type: application/json",
            "-d",
            payload,
            url,
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
        let mut child = c.spawn().ok()?;
        if let Some(mut stdin) = child.stdin.take() {
            for (k, v) in headers {
                let sanitized = v.replace(['\r', '\n', '"'], "");
                let _ = writeln!(stdin, "header = \"{k}: {sanitized}\"");
            }
        }
        let out = child.wait_with_output().ok()?;
        if !out.status.success() {
            return None;
        }
        return serde_json::from_slice::<Value>(&out.stdout).ok();
    }

    let mut child = cmd.spawn().ok()?;
    if let Some(mut stdin) = child.stdin.take() {
        for (k, v) in headers {
            let sanitized = v.replace(['\r', '\n', '"'], "");
            let _ = writeln!(stdin, "header = \"{k}: {sanitized}\"");
        }
    }
    let out = child.wait_with_output().ok()?;
    if !out.status.success() {
        return None;
    }
    serde_json::from_slice::<Value>(&out.stdout).ok()
}

fn format_window_title(minutes: i64, label: Option<String>) -> String {
    if let Some(l) = label {
        return l;
    }
    if minutes >= 25 * 24 * 60 {
        "30 d".into()
    } else if minutes >= 2 * 24 * 60 {
        "7 d".into()
    } else if minutes >= 60 {
        format!("{} h", minutes / 60)
    } else if minutes > 0 {
        format!("{minutes} min")
    } else {
        "Quota".into()
    }
}

fn format_reset(at: Option<DateTime<Utc>>) -> Option<String> {
    at.map(|t| t.with_timezone(&Local).format("%d/%m %H:%M").to_string())
}

fn parse_percent(val: &Value) -> Option<u8> {
    let n = val.as_f64()?;
    (n.is_finite() && (0.0..=100.0).contains(&n)).then(|| n.round() as u8)
}

fn make_window(label: Option<String>, minutes: i64, used_percent: u8, resets_at: Option<DateTime<Utc>>) -> QuotaWindow {
    let used = used_percent.min(100);
    QuotaWindow {
        title: format_window_title(minutes, label),
        minutes,
        used_percent: used,
        left_percent: 100u8.saturating_sub(used),
        resets_text: format_reset(resets_at),
    }
}

fn window_not_reset(at: Option<DateTime<Utc>>) -> bool {
    at.map(|t| t > Utc::now()).unwrap_or(true)
}

/// Returns lowercased running process names on Windows or macOS/Linux.
fn running_process_names() -> HashSet<String> {
    let mut names = HashSet::new();

    #[cfg(target_os = "windows")]
    {
        if let Ok(out) = make_command("tasklist").args(["/NH", "/FO", "CSV"]).output() {
            let text = String::from_utf8_lossy(&out.stdout);
            for line in text.lines() {
                if let Some(first) = line.split(',').next() {
                    let clean = first.trim().trim_matches('"').to_ascii_lowercase();
                    if !clean.is_empty() {
                        names.insert(clean);
                    }
                }
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(out) = make_command("ps").args(["-axo", "comm"]).output() {
            let text = String::from_utf8_lossy(&out.stdout);
            for line in text.lines() {
                let path = line.trim();
                if let Some(base) = Path::new(path).file_name().and_then(|s| s.to_str()) {
                    names.insert(base.to_ascii_lowercase());
                }
            }
        }
    }

    names
}

fn has_any(procs: &HashSet<String>, candidates: &[&str]) -> bool {
    candidates.iter().any(|c| procs.contains(*c))
}

fn fetch_claude() -> Option<ActiveAiQuota> {
    let home = home_dir()?;
    let cfg = std::env::var_os("CLAUDE_CONFIG_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|| home.join(".claude"));
    let creds_path = cfg.join(".credentials.json");
    let raw = std::fs::read_to_string(creds_path).ok()?;
    let creds = serde_json::from_str::<Value>(&raw).ok()?;
    let token = creds
        .pointer("/claudeAiOauth/accessToken")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())?;
    let auth = format!("Bearer {token}");
    let value = curl_json(
        "https://api.anthropic.com/api/oauth/usage",
        "GET",
        &[
            ("Authorization", &auth),
            ("anthropic-beta", "oauth-2025-04-20"),
        ],
        None,
    )?;
    let windows = parse_claude(&value);
    (!windows.is_empty()).then(|| ActiveAiQuota {
        id: "claude".into(),
        name: "Claude".into(),
        windows,
    })
}

pub fn parse_claude(value: &Value) -> Vec<QuotaWindow> {
    [("five_hour", 300), ("seven_day", 10_080)]
        .into_iter()
        .filter_map(|(key, minutes)| {
            let entry = value.get(key)?;
            let used = parse_percent(entry.get("utilization")?)?;
            let resets_at = entry
                .get("resets_at")
                .and_then(Value::as_str)
                .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                .map(|t| t.with_timezone(&Utc));
            if !window_not_reset(resets_at) {
                return None;
            }
            Some(make_window(None, minutes, used, resets_at))
        })
        .collect()
}

fn fetch_codex() -> Option<ActiveAiQuota> {
    let root = std::env::var_os("CODEX_HOME")
        .map(PathBuf::from)
        .or_else(|| home_dir().map(|h| h.join(".codex")))?;

    // Try live API first if auth.json has an access_token
    if let Ok(raw) = std::fs::read_to_string(root.join("auth.json")) {
        if let Ok(creds) = serde_json::from_str::<Value>(&raw) {
            if let Some(token) = creds
                .pointer("/tokens/access_token")
                .and_then(Value::as_str)
                .filter(|s| !s.is_empty())
            {
                let auth = format!("Bearer {token}");
                let mut headers = vec![("Authorization", auth.as_str())];
                let account_owned = creds
                    .pointer("/tokens/account_id")
                    .and_then(Value::as_str)
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_owned());
                if let Some(ref acc) = account_owned {
                    headers.push(("ChatGPT-Account-ID", acc.as_str()));
                }
                if let Some(value) = curl_json(
                    "https://chatgpt.com/backend-api/wham/usage",
                    "GET",
                    &headers,
                    None,
                ) {
                    let windows = parse_codex_api(&value);
                    if !windows.is_empty() {
                        return Some(ActiveAiQuota {
                            id: "codex".into(),
                            name: "Codex".into(),
                            windows,
                        });
                    }
                }
            }
        }
    }

    // Offline fallback: read local rollout session JSONL logs (matches Muelle!)
    let windows = local_codex_windows(&root);
    (!windows.is_empty()).then(|| ActiveAiQuota {
        id: "codex".into(),
        name: "Codex".into(),
        windows,
    })
}

pub fn parse_codex_api(value: &Value) -> Vec<QuotaWindow> {
    ["primary_window", "secondary_window"]
        .into_iter()
        .filter_map(|key| {
            let entry = value.get("rate_limit")?.get(key)?;
            let used = parse_percent(entry.get("used_percent")?)?;
            let minutes = entry.get("limit_window_seconds")?.as_i64()? / 60;
            let resets_at = entry
                .get("reset_at")
                .and_then(Value::as_i64)
                .and_then(|s| DateTime::from_timestamp(s, 0));
            if !window_not_reset(resets_at) {
                return None;
            }
            Some(make_window(None, minutes, used, resets_at))
        })
        .collect()
}

pub fn parse_codex_local(limits: &Value) -> Vec<QuotaWindow> {
    ["primary", "secondary"]
        .into_iter()
        .filter_map(|key| {
            let entry = limits.get(key)?;
            let used = parse_percent(entry.get("used_percent")?)?;
            let minutes = entry.get("window_minutes")?.as_i64()?;
            let resets_at = entry
                .get("resets_at")
                .and_then(Value::as_i64)
                .and_then(|s| DateTime::from_timestamp(s, 0));
            if !window_not_reset(resets_at) {
                return None;
            }
            Some(make_window(None, minutes, used, resets_at))
        })
        .collect()
}

fn local_codex_windows(root: &Path) -> Vec<QuotaWindow> {
    let mut recent = Vec::new();
    let mut pending = vec![root.join("sessions"), root.join("archived_sessions")];
    while let Some(folder) = pending.pop() {
        let Ok(entries) = std::fs::read_dir(folder) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                pending.push(path);
            } else if path.extension().is_some_and(|ext| ext == "jsonl") {
                if let Ok(meta) = entry.metadata() {
                    if let Ok(modified) = meta.modified() {
                        recent.push((modified, path));
                    }
                }
            }
        }
    }
    recent.sort_unstable_by_key(|entry| std::cmp::Reverse(entry.0));
    for (_, path) in recent.into_iter().take(8) {
        let Ok(mut file) = std::fs::File::open(path) else {
            continue;
        };
        let Ok(meta) = file.metadata() else {
            continue;
        };
        let start = meta.len().saturating_sub(256 * 1024);
        if file.seek(SeekFrom::Start(start)).is_err() {
            continue;
        }
        let mut tail = Vec::new();
        if file.read_to_end(&mut tail).is_err() {
            continue;
        }
        for line in tail.split(|b| *b == b'\n').rev() {
            if !line.windows(13).any(|w| w == b"\"rate_limits\"") {
                continue;
            }
            let Ok(rec) = serde_json::from_slice::<Value>(line) else {
                continue;
            };
            if rec.pointer("/payload/type").and_then(Value::as_str) != Some("token_count") {
                continue;
            }
            if let Some(limits) = rec.pointer("/payload/rate_limits") {
                let windows = parse_codex_local(limits);
                if !windows.is_empty() {
                    return windows;
                }
            }
        }
    }
    vec![]
}

fn find_agy_bin() -> Option<PathBuf> {
    let bin_name = if cfg!(target_os = "windows") {
        "agy.exe"
    } else {
        "agy"
    };
    if let Some(path_var) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path_var) {
            let candidate = dir.join(bin_name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    // Check official Antigravity CLI location (`~/.gemini/bin/agy[.exe]`)
    if let Some(home) = home_dir() {
        for rel in [
            format!(".gemini/bin/{bin_name}"),
            format!(".local/bin/{bin_name}"),
        ] {
            let candidate = home.join(rel);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    #[cfg(target_os = "windows")]
    if let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) {
        for rel in ["agy\\bin\\agy.exe", "Programs\\antigravity\\bin\\agy.exe"] {
            let candidate = local.join(rel);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}

fn fetch_antigravity() -> Option<ActiveAiQuota> {
    let bin = find_agy_bin()?;
    let mut cmd = Command::new(bin);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);
    let out = cmd
        .args(["usage", "--json"])
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let val = serde_json::from_slice::<Value>(&out.stdout).ok()?;
    let windows = parse_antigravity(&val);
    (!windows.is_empty()).then(|| ActiveAiQuota {
        id: "antigravity".into(),
        name: "Antigravity".into(),
        windows,
    })
}

pub fn parse_antigravity(value: &Value) -> Vec<QuotaWindow> {
    let mut windows = Vec::new();
    let mut bucket_refs: Vec<&Value> = Vec::new();

    // Real `agy usage --json` format: command.data.groups[].buckets[]
    if let Some(groups) = value
        .pointer("/command/data/groups")
        .or_else(|| value.get("groups"))
        .and_then(Value::as_array)
    {
        for group in groups {
            if let Some(list) = group.get("buckets").and_then(Value::as_array) {
                bucket_refs.extend(list.iter());
            }
        }
    }

    // Fallback flat formats
    if bucket_refs.is_empty() {
        if let Some(list) = value
            .get("buckets")
            .or_else(|| value.get("windows"))
            .or_else(|| value.pointer("/quota/buckets"))
            .and_then(Value::as_array)
        {
            bucket_refs.extend(list.iter());
        }
    }

    for bucket in bucket_refs {
        let win_key = bucket
            .get("window")
            .or_else(|| bucket.get("id"))
            .or_else(|| bucket.get("name"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_ascii_lowercase();
        let minutes = match win_key.as_str() {
            "5h" | "gemini-5h" => 300,
            "weekly" | "week" | "7d" | "gemini-weekly" => 10_080,
            _ => continue,
        };
        let fraction = bucket
            .get("remaining_fraction")
            .or_else(|| bucket.pointer("/remaining/remainingFraction"))
            .or_else(|| bucket.get("remainingFraction"))
            .and_then(Value::as_f64);
        let Some(f) = fraction.filter(|v| v.is_finite() && (0.0..=1.0).contains(v)) else {
            continue;
        };
        let resets_at = bucket
            .get("reset_time")
            .or_else(|| bucket.pointer("/remaining/resetTime"))
            .or_else(|| bucket.get("resetTime"))
            .and_then(Value::as_str)
            .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
            .map(|t| t.with_timezone(&Utc));
        if !window_not_reset(resets_at) {
            continue;
        }
        let used = ((1.0 - f) * 100.0).round() as u8;
        windows.push(make_window(None, minutes, used, resets_at));
    }
    windows.sort_unstable_by_key(|w| w.minutes);
    windows
}

fn fetch_gemini_cli() -> Option<ActiveAiQuota> {
    let home = home_dir()?;
    let cfg = std::env::var_os("GEMINI_CLI_HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|| home.join(".gemini"));
    let raw = std::fs::read_to_string(cfg.join("oauth_creds.json")).ok()?;
    let creds = serde_json::from_str::<Value>(&raw).ok()?;
    let token = creds
        .get("access_token")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())?;
    if creds
        .get("expiry_date")
        .and_then(Value::as_i64)
        .is_some_and(|exp| exp <= Utc::now().timestamp_millis())
    {
        return None;
    }
    let auth = format!("Bearer {token}");
    let project = curl_json(
        "https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist",
        "POST",
        &[("Authorization", &auth)],
        Some(r#"{"metadata":{"ideType":"GEMINI_CLI","pluginType":"GEMINI"}}"#),
    )?;
    let body = project
        .get("cloudaicompanionProject")
        .and_then(Value::as_str)
        .map(|p| serde_json::json!({ "project": p }).to_string())
        .unwrap_or_else(|| "{}".into());
    let val = curl_json(
        "https://cloudcode-pa.googleapis.com/v1internal:retrieveUserQuota",
        "POST",
        &[("Authorization", &auth)],
        Some(&body),
    )?;
    let windows = parse_gemini(&val);
    (!windows.is_empty()).then(|| ActiveAiQuota {
        id: "gemini".into(),
        name: "Gemini".into(),
        windows,
    })
}

pub fn parse_gemini(value: &Value) -> Vec<QuotaWindow> {
    let Some(buckets) = value.get("buckets").and_then(Value::as_array) else {
        return vec![];
    };
    ["Pro", "Flash"]
        .into_iter()
        .filter_map(|family| {
            let best = buckets
                .iter()
                .filter(|b| {
                    b.get("modelId")
                        .and_then(Value::as_str)
                        .is_some_and(|m| {
                            let ml = m.to_ascii_lowercase();
                            if family == "Pro" {
                                ml.contains("pro")
                            } else {
                                ml.contains("flash") && !ml.contains("flash-lite")
                            }
                        })
                })
                .filter_map(|b| {
                    let rem = b.get("remainingFraction")?.as_f64()?;
                    (rem.is_finite() && (0.0..=1.0).contains(&rem)).then_some((rem, b))
                })
                .min_by(|a, b| a.0.total_cmp(&b.0))?;
            let resets_at = best
                .1
                .get("resetTime")
                .and_then(Value::as_str)
                .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                .map(|t| t.with_timezone(&Utc));
            let used = ((1.0 - best.0) * 100.0).round() as u8;
            Some(make_window(Some(family.into()), 0, used, resets_at))
        })
        .collect()
}

fn find_zai_token() -> Option<String> {
    if let Ok(k) = std::env::var("ZAI_API_KEY").or_else(|_| std::env::var("ZHIPU_API_KEY")) {
        let trimmed = k.trim();
        if !trimmed.is_empty() {
            return Some(trimmed.to_owned());
        }
    }
    let home = home_dir()?;
    let mut paths = vec![
        home.join(".local/share/opencode/auth.json"),
        home.join(".config/opencode/auth.json"),
    ];
    if let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) {
        paths.push(local.join("opencode/auth.json"));
    }
    if let Some(roaming) = std::env::var_os("APPDATA").map(PathBuf::from) {
        paths.push(roaming.join("opencode/auth.json"));
    }
    for path in paths {
        let Ok(raw) = std::fs::read_to_string(path) else {
            continue;
        };
        let Ok(val) = serde_json::from_str::<Value>(&raw) else {
            continue;
        };
        for key in ["zai-coding-plan", "zai"] {
            if let Some(k) = val
                .get(key)
                .and_then(|e| e.get("key"))
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty() && *s != "opencode-oauth-dummy-key")
            {
                return Some(k.to_owned());
            }
        }
    }
    None
}

fn fetch_zai() -> Option<ActiveAiQuota> {
    let token = find_zai_token()?;
    for endpoint in [
        "https://api.z.ai/api/monitor/usage/quota/limit",
        "https://open.bigmodel.cn/api/monitor/usage/quota/limit",
    ] {
        if let Some(value) = curl_json(endpoint, "GET", &[("Authorization", &token)], None) {
            let windows = parse_zai(&value);
            if !windows.is_empty() {
                return Some(ActiveAiQuota {
                    id: "zai".into(),
                    name: "Z.ai GLM".into(),
                    windows,
                });
            }
        }
    }
    None
}

pub fn parse_zai(value: &Value) -> Vec<QuotaWindow> {
    if value.get("success").and_then(Value::as_bool) != Some(true)
        || value.get("code").and_then(Value::as_i64) != Some(200)
    {
        return vec![];
    }
    let Some(limits) = value.pointer("/data/limits").and_then(Value::as_array) else {
        return vec![];
    };
    let mut windows = Vec::new();
    for entry in limits {
        if entry.get("type").and_then(Value::as_str) != Some("TOKENS_LIMIT") {
            continue;
        }
        let minutes = match (
            entry.get("unit").and_then(Value::as_i64),
            entry.get("number").and_then(Value::as_i64),
        ) {
            (Some(3), Some(5)) => 300,
            (Some(6), Some(1)) => 10_080,
            _ => continue,
        };
        let used = entry.get("percentage").and_then(parse_percent).or_else(|| {
            let current = entry
                .get("currentValue")
                .or_else(|| entry.get("usage"))
                .and_then(Value::as_f64)?;
            let remaining = entry.get("remaining").and_then(Value::as_f64)?;
            let total = current + remaining;
            (total > 0.0).then(|| (current * 100.0 / total).clamp(0.0, 100.0).round() as u8)
        });
        let Some(used_percent) = used else {
            continue;
        };
        let resets_at = entry
            .get("nextResetTime")
            .and_then(Value::as_i64)
            .and_then(DateTime::from_timestamp_millis);
        if !window_not_reset(resets_at) {
            continue;
        }
        windows.push(make_window(None, minutes, used_percent, resets_at));
    }
    windows.sort_unstable_by_key(|w| w.minutes);
    windows
}

/// Returns ONLY currently running AI clients that report real session quota windows (like Muelle).
pub fn fetch_active_quotas(force: bool) -> Vec<ActiveAiQuota> {
    if !force {
        if let Ok(guard) = quota_cache().lock() {
            if let Some(cached) = guard.as_ref() {
                if cached.fetched_at.elapsed() < CACHE_TTL {
                    return cached.items.clone();
                }
            }
        }
    }

    let procs = running_process_names();
    let mut items = Vec::new();

    if has_any(&procs, &["claude.exe", "claude"]) {
        if let Some(q) = fetch_claude() {
            items.push(q);
        }
    }
    if has_any(&procs, &["codex.exe", "codex"]) {
        if let Some(q) = fetch_codex() {
            items.push(q);
        }
    }
    if has_any(
        &procs,
        &[
            "antigravity.exe",
            "antigravity ide.exe",
            "antigravity ide",
            "antigravity",
            "agy.exe",
            "agy",
        ],
    ) {
        if let Some(q) = fetch_antigravity() {
            items.push(q);
        }
    } else if has_any(&procs, &["gemini.exe", "gemini"]) {
        if let Some(q) = fetch_gemini_cli() {
            items.push(q);
        }
    }
    if has_any(
        &procs,
        &[
            "opencode.exe",
            "opencode",
            "opencode-desktop.exe",
            "opencode-cli.exe",
            "zai.exe",
            "zai",
        ],
    ) {
        if let Some(q) = fetch_zai() {
            items.push(q);
        }
    }

    if let Ok(mut guard) = quota_cache().lock() {
        *guard = Some(CachedQuotas {
            fetched_at: Instant::now(),
            items: items.clone(),
        });
    }
    items
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_claude_five_hour_and_seven_day_windows() {
        let json = serde_json::json!({
            "five_hour": { "utilization": 42.4, "resets_at": "2099-01-01T12:00:00Z" },
            "seven_day": { "utilization": 71.9, "resets_at": "2099-01-07T00:00:00Z" }
        });
        let w = parse_claude(&json);
        assert_eq!(w.len(), 2);
        assert_eq!(w[0].title, "5 h");
        assert_eq!(w[0].used_percent, 42);
        assert_eq!(w[0].left_percent, 58);
        assert_eq!(w[1].title, "7 d");
        assert_eq!(w[1].used_percent, 72);
        assert_eq!(w[1].left_percent, 28);
    }

    #[test]
    fn parses_codex_api_and_local_windows() {
        let api = serde_json::json!({
            "rate_limit": {
                "primary_window": { "used_percent": 30, "limit_window_seconds": 18000, "reset_at": 4070908800i64 },
                "secondary_window": { "used_percent": 65, "limit_window_seconds": 604800, "reset_at": 4070908800i64 }
            }
        });
        let w = parse_codex_api(&api);
        assert_eq!(w.len(), 2);
        assert_eq!(w[0].title, "5 h");
        assert_eq!(w[0].left_percent, 70);
        assert_eq!(w[1].title, "7 d");
        assert_eq!(w[1].left_percent, 35);

        let local = serde_json::json!({
            "primary": { "used_percent": 80, "window_minutes": 300, "resets_at": 4070908800i64 }
        });
        let lw = parse_codex_local(&local);
        assert_eq!(lw.len(), 1);
        assert_eq!(lw[0].left_percent, 20);
    }

    #[test]
    fn parses_zai_coding_plan_limits() {
        let json = serde_json::json!({
            "success": true,
            "code": 200,
            "data": {
                "limits": [
                    { "type": "TOKENS_LIMIT", "unit": 6, "number": 1, "percentage": 25.0, "nextResetTime": 4070908800000i64 },
                    { "type": "TOKENS_LIMIT", "unit": 3, "number": 5, "currentValue": 50, "remaining": 50, "nextResetTime": 4070908800000i64 }
                ]
            }
        });
        let w = parse_zai(&json);
        assert_eq!(w.len(), 2);
        assert_eq!(w[0].title, "5 h");
        assert_eq!(w[0].left_percent, 50);
        assert_eq!(w[1].title, "7 d");
        assert_eq!(w[1].left_percent, 75);
    }

    #[test]
    fn drops_expired_windows() {
        let expired = serde_json::json!({
            "five_hour": { "utilization": 99.0, "resets_at": "2020-01-01T00:00:00Z" }
        });
        assert!(parse_claude(&expired).is_empty());
    }

    #[test]
    fn parses_real_antigravity_cli_json_shape() {
        let json = serde_json::json!({
            "status": "SUCCESS",
            "command": {
                "name": "usage",
                "data": {
                    "groups": [{
                        "name": "Gemini Models",
                        "buckets": [
                            { "id": "gemini-weekly", "window": "weekly", "remaining_fraction": 0.26911503, "reset_time": "2099-01-07T00:00:00Z" },
                            { "id": "gemini-5h", "window": "5h", "remaining_fraction": 0.6787769, "reset_time": "2099-01-01T05:00:00Z" }
                        ]
                    }]
                }
            }
        });
        let w = parse_antigravity(&json);
        assert_eq!(w.len(), 2);
        assert_eq!(w[0].title, "5 h");
        assert_eq!(w[0].left_percent, 68);
        assert_eq!(w[1].title, "7 d");
        assert_eq!(w[1].left_percent, 27);
    }
}
