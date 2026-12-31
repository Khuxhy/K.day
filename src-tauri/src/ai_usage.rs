use serde::Serialize;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiToolStatus {
    pub id: String,
    pub name: String,
    pub detected: bool,
    pub signed_in: bool,
    pub status_label: String,
    pub detail: String,
    pub last_active_ms: Option<u64>,
}

fn home_dir() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
}

fn app_data_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        return std::env::var_os("APPDATA").map(PathBuf::from);
    }
    #[cfg(target_os = "macos")]
    {
        return home_dir().map(|h| h.join("Library").join("Application Support"));
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        return std::env::var_os("XDG_CONFIG_HOME")
            .map(PathBuf::from)
            .or_else(|| home_dir().map(|h| h.join(".config")));
    }
}

fn modified_ms(path: &Path) -> Option<u64> {
    let meta = std::fs::metadata(path).ok()?;
    let modified = meta.modified().ok()?;
    modified
        .duration_since(UNIX_EPOCH)
        .ok()
        .map(|d| d.as_millis() as u64)
}

fn latest_modified_ms(paths: &[PathBuf]) -> Option<u64> {
    paths.iter().filter_map(|p| modified_ms(p)).max()
}

fn count_recent_files(dir: &Path, max_age_secs: u64) -> usize {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return 0;
    };
    let now = SystemTime::now();
    entries
        .flatten()
        .filter(|entry| {
            let Ok(meta) = entry.metadata() else {
                return false;
            };
            let Ok(modified) = meta.modified() else {
                return false;
            };
            now.duration_since(modified)
                .map(|age| age.as_secs() <= max_age_secs)
                .unwrap_or(false)
        })
        .count()
}

fn check_claude(home: &Path) -> AiToolStatus {
    let dir = home.join(".claude");
    let creds = dir.join(".credentials.json");
    let config = home.join(".claude.json");
    let detected = dir.exists() || config.exists();
    let signed_in = creds.exists();
    let last_active_ms = latest_modified_ms(&[creds, config, dir.clone()]);
    let status_label = if signed_in {
        "Connected".into()
    } else if detected {
        "Installed".into()
    } else {
        "Not found".into()
    };
    let detail = if signed_in {
        "Local Claude Code session detected".into()
    } else if detected {
        "Config found, sign in to Claude Code".into()
    } else {
        "No ~/.claude config found".into()
    };
    AiToolStatus {
        id: "claude".into(),
        name: "Claude Code".into(),
        detected,
        signed_in,
        status_label,
        detail,
        last_active_ms,
    }
}

fn check_codex(home: &Path) -> AiToolStatus {
    let dir = home.join(".codex");
    let auth = dir.join("auth.json");
    let sessions = dir.join("sessions");
    let detected = dir.exists();
    let signed_in = auth.exists();
    let recent_sessions = count_recent_files(&sessions, 86_400);
    let last_active_ms = latest_modified_ms(&[auth, sessions, dir]);
    let status_label = if signed_in {
        "Connected".into()
    } else if detected {
        "Installed".into()
    } else {
        "Not found".into()
    };
    let detail = if recent_sessions > 0 {
        format!("{recent_sessions} session file(s) updated in 24h")
    } else if signed_in {
        "Local Codex sign-in detected".into()
    } else if detected {
        "Config found, no auth.json".into()
    } else {
        "No ~/.codex config found".into()
    };
    AiToolStatus {
        id: "codex".into(),
        name: "Codex".into(),
        detected,
        signed_in,
        status_label,
        detail,
        last_active_ms,
    }
}

fn check_cursor(home: &Path, app_data: Option<&Path>) -> AiToolStatus {
    let dot_dir = home.join(".cursor");
    let app_dir = app_data.map(|d| d.join("Cursor"));
    let detected = dot_dir.exists() || app_dir.as_ref().map(|p| p.exists()).unwrap_or(false);
    let mut paths = vec![dot_dir];
    if let Some(d) = app_dir {
        paths.push(d);
    }
    let last_active_ms = latest_modified_ms(&paths);
    AiToolStatus {
        id: "cursor".into(),
        name: "Cursor".into(),
        detected,
        signed_in: detected,
        status_label: if detected { "Installed" } else { "Not found" }.into(),
        detail: if detected {
            "Local Cursor data found (quota requires web dashboard)".into()
        } else {
            "No Cursor data folder found".into()
        },
        last_active_ms,
    }
}

fn check_antigravity(home: &Path) -> AiToolStatus {
    let dir = home.join(".gemini").join("antigravity");
    let detected = dir.exists();
    let brain = dir.join("brain");
    let recent_convos = count_recent_files(&brain, 86_400);
    let last_active_ms = latest_modified_ms(&[brain, dir]);
    let detail = if recent_convos > 0 {
        format!("{recent_convos} active conversation(s) in 24h")
    } else if detected {
        "Local Antigravity folder detected".into()
    } else {
        "No ~/.gemini/antigravity folder found".into()
    };
    AiToolStatus {
        id: "antigravity".into(),
        name: "Antigravity".into(),
        detected,
        signed_in: detected,
        status_label: if detected { "Active" } else { "Not found" }.into(),
        detail,
        last_active_ms,
    }
}

fn check_gemini(home: &Path) -> AiToolStatus {
    let dir = home.join(".gemini");
    let oauth = dir.join("oauth_creds.json");
    let settings = dir.join("settings.json");
    let detected = oauth.exists() || settings.exists();
    let signed_in = oauth.exists();
    let last_active_ms = latest_modified_ms(&[oauth, settings]);
    let status_label = if signed_in {
        "Connected".into()
    } else if detected {
        "Installed".into()
    } else {
        "Not found".into()
    };
    let detail = if signed_in {
        "Local Gemini CLI sign-in detected".into()
    } else if detected {
        "Gemini CLI config found".into()
    } else {
        "No Gemini CLI config found".into()
    };
    AiToolStatus {
        id: "gemini".into(),
        name: "Gemini CLI".into(),
        detected,
        signed_in,
        status_label,
        detail,
        last_active_ms,
    }
}

fn check_glm(home: &Path) -> AiToolStatus {
    let has_env = std::env::var_os("ZAI_API_KEY")
        .map(|v| !v.is_empty())
        .unwrap_or(false);
    let opencode_auth = home.join(".config").join("opencode").join("auth.json");
    let has_opencode_zai = std::fs::read_to_string(&opencode_auth)
        .ok()
        .and_then(|raw| serde_json::from_str::<serde_json::Value>(&raw).ok())
        .map(|val| val.get("zai").is_some() || val.get("z.ai").is_some() || val.get("glm").is_some())
        .unwrap_or(false);
    let detected = has_env || has_opencode_zai;
    let detail = if has_env {
        "ZAI_API_KEY env var configured".into()
    } else if has_opencode_zai {
        "Found in OpenCode auth.json (keys kept private)".into()
    } else {
        "Set ZAI_API_KEY or configure OpenCode".into()
    };
    AiToolStatus {
        id: "glm".into(),
        name: "Z.ai GLM".into(),
        detected,
        signed_in: detected,
        status_label: if detected { "Configured" } else { "Not found" }.into(),
        detail,
        last_active_ms: if has_opencode_zai {
            modified_ms(&opencode_auth)
        } else {
            None
        },
    }
}

pub fn scan_ai_tools() -> Vec<AiToolStatus> {
    let Some(home) = home_dir() else {
        return vec![];
    };
    let app_data = app_data_dir();
    vec![
        check_claude(&home),
        check_codex(&home),
        check_cursor(&home, app_data.as_deref()),
        check_antigravity(&home),
        check_gemini(&home),
        check_glm(&home),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scan_returns_all_six_known_providers_without_panicking() {
        let items = scan_ai_tools();
        if home_dir().is_some() {
            assert_eq!(items.len(), 6);
            let ids: Vec<_> = items.iter().map(|i| i.id.as_str()).collect();
            assert_eq!(
                ids,
                vec!["claude", "codex", "cursor", "antigravity", "gemini", "glm"]
            );
        }
    }
}
