use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

use crate::store::AppState;

static IS_FULLSCREEN: AtomicBool = AtomicBool::new(false);

pub fn is_fullscreen_active() -> bool {
    IS_FULLSCREEN.load(Ordering::Relaxed)
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ActiveAppInfo {
    pub app: String,
    pub category: &'static str,
    pub fullscreen: bool,
}

/// Returns `true` when `win` covers the entire `monitor` rect (within 2px tolerance),
/// which distinguishes true fullscreen video/apps from normal maximized windows (which leave the taskbar visible).
pub fn rects_cover_monitor(
    win: (i32, i32, i32, i32),
    mon: (i32, i32, i32, i32),
) -> bool {
    let (wl, wt, wr, wb) = win;
    let (ml, mt, mr, mb) = mon;
    if wr <= wl || wb <= wt || mr <= ml || mb <= mt {
        return false;
    }
    wl <= ml + 2 && wt <= mt + 2 && wr >= mr - 2 && wb >= mb - 2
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
fn foreground_state() -> Option<(String, bool)> {
    use std::ffi::c_void;
    use std::path::Path;

    const PROCESS_QUERY_LIMITED_INFORMATION: u32 = 0x1000;
    const MONITOR_DEFAULTTONEAREST: u32 = 2;

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[repr(C)]
    struct MonitorInfo {
        cb_size: u32,
        rc_monitor: Rect,
        rc_work: Rect,
        dw_flags: u32,
    }

    extern "system" {
        fn GetForegroundWindow() -> *mut c_void;
        fn GetWindowThreadProcessId(hwnd: *mut c_void, lpdw_process_id: *mut u32) -> u32;
        fn GetWindowRect(hwnd: *mut c_void, lp_rect: *mut Rect) -> i32;
        fn GetClassNameW(hwnd: *mut c_void, lp_class_name: *mut u16, n_max_count: i32) -> i32;
        fn MonitorFromWindow(hwnd: *mut c_void, dw_flags: u32) -> *mut c_void;
        fn GetMonitorInfoW(h_monitor: *mut c_void, lpmi: *mut MonitorInfo) -> i32;
        fn OpenProcess(
            dw_desired_access: u32,
            b_inherit_handle: i32,
            dw_process_id: u32,
        ) -> *mut c_void;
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

        // Ignore desktop / taskbar shell windows so they never trigger fullscreen hide
        let mut class_buf = [0u16; 128];
        let class_len = GetClassNameW(hwnd, class_buf.as_mut_ptr(), class_buf.len() as i32);
        let class_name = if class_len > 0 {
            String::from_utf16_lossy(&class_buf[..class_len as usize])
        } else {
            String::new()
        };
        let is_shell = matches!(
            class_name.as_str(),
            "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd"
        );

        let mut fullscreen = false;
        if !is_shell {
            let mut win_rect = Rect::default();
            if GetWindowRect(hwnd, &mut win_rect) != 0 {
                let hmon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
                if !hmon.is_null() {
                    let mut mi = MonitorInfo {
                        cb_size: std::mem::size_of::<MonitorInfo>() as u32,
                        rc_monitor: Rect::default(),
                        rc_work: Rect::default(),
                        dw_flags: 0,
                    };
                    if GetMonitorInfoW(hmon, &mut mi) != 0 {
                        fullscreen = rects_cover_monitor(
                            (win_rect.left, win_rect.top, win_rect.right, win_rect.bottom),
                            (
                                mi.rc_monitor.left,
                                mi.rc_monitor.top,
                                mi.rc_monitor.right,
                                mi.rc_monitor.bottom,
                            ),
                        );
                    }
                }
            }
        }

        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return Some((String::new(), fullscreen));
        }
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return Some((String::new(), fullscreen));
        }
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut len);
        CloseHandle(handle);
        let app = if ok != 0 && len > 0 {
            let full = String::from_utf16_lossy(&buf[..len as usize]);
            Path::new(&full)
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_owned()
        } else {
            String::new()
        };
        Some((app, fullscreen))
    }
}

#[cfg(target_os = "macos")]
fn foreground_state() -> Option<(String, bool)> {
    let app_out = std::process::Command::new("osascript")
        .args([
            "-e",
            "tell application \"System Events\" to get name of first application process whose frontmost is true",
        ])
        .output()
        .ok()?;
    let app = if app_out.status.success() {
        String::from_utf8_lossy(&app_out.stdout).trim().to_owned()
    } else {
        String::new()
    };

    let fs_out = std::process::Command::new("osascript")
        .args([
            "-e",
            "tell application \"System Events\" to tell (first application process whose frontmost is true) to get value of attribute \"AXFullScreen\" of front window",
        ])
        .output()
        .ok();
    let fullscreen = fs_out
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim() == "true")
        .unwrap_or(false);

    Some((app, fullscreen))
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn foreground_state() -> Option<(String, bool)> {
    None
}

pub fn current_active_app() -> Option<ActiveAppInfo> {
    let (app, fullscreen) = foreground_state()?;
    let category = classify_app(&app);
    Some(ActiveAppInfo {
        app,
        category,
        fullscreen,
    })
}

pub fn start_watcher(app_handle: AppHandle) {
    std::thread::spawn(move || {
        let mut last_category = String::new();
        let mut last_fullscreen = false;
        loop {
            if let Some(info) = current_active_app() {
                if info.fullscreen != last_fullscreen {
                    last_fullscreen = info.fullscreen;
                    IS_FULLSCREEN.store(info.fullscreen, Ordering::Relaxed);
                    if let Some(pet) = app_handle.get_webview_window("pet") {
                        if info.fullscreen {
                            let _ = pet.hide();
                        } else {
                            let should_show = app_handle
                                .state::<AppState>()
                                .data
                                .lock()
                                .map(|d| {
                                    d.settings.pet_enabled && d.settings.floating_pet_mode == "always"
                                })
                                .unwrap_or(false);
                            if should_show {
                                let _ = pet.show();
                            }
                        }
                    }
                }

                if !info.app.is_empty() && info.category != last_category {
                    last_category = info.category.to_owned();
                    let payload = serde_json::json!({
                        "app": info.app,
                        "category": info.category,
                    });
                    let _ = app_handle.emit_to("pet", "kday://active-app", payload.clone());
                    let _ = app_handle.emit_to("main", "kday://active-app", payload);
                }
            }
            std::thread::sleep(Duration::from_secs(2));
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
        assert_eq!(classify_app("my_barcode_reader.exe"), "idle");
        assert_eq!(classify_app("searchhost.exe"), "idle");
        assert_eq!(classify_app("awtv_player.exe"), "idle");
    }

    #[test]
    fn detects_fullscreen_window_vs_maximized_with_taskbar() {
        // Exact 1080p fullscreen
        assert!(rects_cover_monitor((0, 0, 1920, 1080), (0, 0, 1920, 1080)));
        // 1px border tolerance
        assert!(rects_cover_monitor((1, 1, 1919, 1079), (0, 0, 1920, 1080)));
        // Secondary monitor with negative coordinates
        assert!(rects_cover_monitor((-1920, 0, 0, 1080), (-1920, 0, 0, 1080)));
        // Normal maximized window leaving a 40px taskbar -> NOT fullscreen!
        assert!(!rects_cover_monitor((0, 0, 1920, 1040), (0, 0, 1920, 1080)));
        // Normal windowed app -> NOT fullscreen!
        assert!(!rects_cover_monitor((100, 100, 1280, 800), (0, 0, 1920, 1080)));
    }
}
