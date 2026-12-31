use std::time::Duration;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ActiveAppInfo {
    pub app: String,
    pub category: &'static str,
}

pub fn classify_app(raw_name: &str) -> &'static str {
    let name = raw_name.trim().to_ascii_lowercase();
    let stem = name.strip_suffix(".exe").unwrap_or(&name);

    const CODING_EXACT: &[&str] = &[
        "code",
        "code - insiders",
        "cursor",
        "antigravity",
        "antigravity ide",
        "agy",
        "claude",
        "codex",
        "zed",
        "idea",
        "idea64",
        "intellij idea",
        "webstorm",
        "webstorm64",
        "pycharm",
        "pycharm64",
        "rider",
        "rider64",
        "goland",
        "goland64",
        "nvim",
        "neovim",
        "windowsterminal",
        "wt",
        "powershell",
        "pwsh",
        "iterm2",
        "terminal",
        "warp",
        "alacritty",
        "kitty",
        "wezterm",
        "wezterm-gui",
        "xcode",
        "studio64",
        "android studio",
        "opencode",
    ];
    if CODING_EXACT.contains(&stem)
        || stem.starts_with("antigravity")
        || stem.starts_with("intellij")
        || stem.starts_with("android studio")
    {
        return "coding";
    }

    const MEETING_EXACT: &[&str] = &[
        "ms-teams",
        "teams",
        "microsoft teams",
        "zoom",
        "slack",
        "discord",
        "webex",
        "facetime",
        "skype",
    ];
    if MEETING_EXACT.contains(&stem) || stem.starts_with("microsoft teams") {
        return "meeting";
    }

    const ENTERTAINMENT_EXACT: &[&str] = &[
        "chrome",
        "google chrome",
        "msedge",
        "microsoft edge",
        "safari",
        "firefox",
        "brave",
        "arc",
        "opera",
        "vlc",
        "mpv",
        "netflix",
        "spotify",
        "music",
        "youtube",
    ];
    if ENTERTAINMENT_EXACT.contains(&stem)
        || stem.starts_with("google chrome")
        || stem.starts_with("microsoft edge")
    {
        return "entertainment";
    }

    "idle"
}

#[cfg(target_os = "windows")]
fn foreground_app_name() -> Option<String> {
    use std::ffi::c_void;
    use std::path::Path;

    const PROCESS_QUERY_LIMITED_INFORMATION: u32 = 0x1000;

    extern "system" {
        fn GetForegroundWindow() -> *mut c_void;
        fn GetWindowThreadProcessId(hwnd: *mut c_void, lpdw_process_id: *mut u32) -> u32;
        fn OpenProcess(dw_desired_access: u32, b_inherit_handle: i32, dw_process_id: u32)
            -> *mut c_void;
        fn QueryFullProcessImageNameW(
            h_process: *mut c_void,
            dw_flags: u32,
            lp_exe_name: *mut u16,
            lpdw_size: *mut u32,
        ) -> i32;
        fn CloseHandle(h_object: *mut c_void) -> i32;
    }

    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return None;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return None;
        }
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut len);
        CloseHandle(handle);
        if ok == 0 || len == 0 {
            return None;
        }
        let full = String::from_utf16_lossy(&buf[..len as usize]);
        Path::new(&full)
            .file_stem()
            .and_then(|s| s.to_str())
            .map(|s| s.to_owned())
    }
}

#[cfg(target_os = "macos")]
fn foreground_app_name() -> Option<String> {
    let out = std::process::Command::new("osascript")
        .args([
            "-e",
            "tell application \"System Events\" to get name of first application process whose frontmost is true",
        ])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let name = String::from_utf8_lossy(&out.stdout).trim().to_owned();
    (!name.is_empty()).then_some(name)
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn foreground_app_name() -> Option<String> {
    None
}

pub fn current_active_app() -> Option<ActiveAppInfo> {
    let app = foreground_app_name()?;
    let category = classify_app(&app);
    Some(ActiveAppInfo { app, category })
}

pub fn start_watcher(app_handle: AppHandle) {
    std::thread::spawn(move || {
        let mut last_category = String::new();
        loop {
            if let Some(info) = current_active_app() {
                if info.category != last_category {
                    last_category = info.category.to_owned();
                    let payload = serde_json::json!({
                        "app": info.app,
                        "category": info.category,
                    });
                    let _ = app_handle.emit_to("pet", "kday://active-app", payload.clone());
                    let _ = app_handle.emit_to("main", "kday://active-app", payload);
                }
            }
            std::thread::sleep(Duration::from_secs(3));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_coding_meeting_entertainment_and_idle() {
        assert_eq!(classify_app("Code.exe"), "coding");
        assert_eq!(classify_app("Antigravity IDE.exe"), "coding");
        assert_eq!(classify_app("cursor.exe"), "coding");
        assert_eq!(classify_app("claude"), "coding");
        assert_eq!(classify_app("codex.exe"), "coding");
        assert_eq!(classify_app("ms-teams.exe"), "meeting");
        assert_eq!(classify_app("Zoom"), "meeting");
        assert_eq!(classify_app("chrome.exe"), "entertainment");
        assert_eq!(classify_app("msedge.exe"), "entertainment");
        assert_eq!(classify_app("Safari"), "entertainment");
        assert_eq!(classify_app("explorer.exe"), "idle");
        // Ensure short tokens do NOT false-positive match unrelated apps
        assert_eq!(classify_app("my_barcode_reader.exe"), "idle");
        assert_eq!(classify_app("searchhost.exe"), "idle");
        assert_eq!(classify_app("awtv_player.exe"), "idle");
    }
}
