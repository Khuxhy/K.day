use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

pub struct AppState {
    pub data: Mutex<AppData>,
    #[cfg(not(mobile))]
    pub last_tray_state: Mutex<Option<(usize, usize, bool)>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: String,
    pub title: String,
    pub date: Option<String>,
    pub time: Option<String>,
    #[serde(default)]
    pub recurrence: Option<String>,
    pub completed: bool,
    pub completed_at: Option<String>,
    #[serde(default)]
    pub treat_awarded: bool,
    pub carry_count: u32,
    pub original_date: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DayMeta {
    pub sticker: Option<String>,
}

fn default_true() -> bool {
    true
}

fn default_pet_style() -> String {
    "chibi".into()
}

fn default_floating_pet_mode() -> String {
    "events".into()
}

fn default_hydration_interval_min() -> u32 {
    60
}

fn default_eye_care_interval_min() -> u32 {
    20
}

fn default_pet_message_duration_sec() -> u32 {
    4
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PetPosition {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub theme_id: String,
    pub auto_system_theme: bool,
    pub morning_digest_enabled: bool,
    pub morning_digest_time: String,
    pub evening_sweep_enabled: bool,
    pub evening_sweep_time: String,
    pub sound_enabled: bool,
    pub week_starts_on: u8,
    pub launch_at_login: bool,
    pub global_shortcut: String,
    pub show_tray_progress: bool,
    #[serde(default = "default_true")]
    pub pet_enabled: bool,
    #[serde(default = "default_pet_style")]
    pub pet_style: String,
    #[serde(default = "default_floating_pet_mode")]
    pub floating_pet_mode: String,
    #[serde(default)]
    pub floating_pet_pos: Option<PetPosition>,
    #[serde(default = "default_true")]
    pub auto_check_updates: bool,
    #[serde(default = "default_true")]
    pub hydration_enabled: bool,
    #[serde(default = "default_hydration_interval_min")]
    pub hydration_interval_min: u32,
    #[serde(default = "default_true")]
    pub eye_care_enabled: bool,
    #[serde(default = "default_eye_care_interval_min")]
    pub eye_care_interval_min: u32,
    #[serde(default = "default_pet_message_duration_sec")]
    pub pet_message_duration_sec: u32,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme_id: "midnight-ink".into(),
            auto_system_theme: false,
            morning_digest_enabled: true,
            morning_digest_time: "09:00".into(),
            evening_sweep_enabled: true,
            evening_sweep_time: "20:00".into(),
            sound_enabled: true,
            week_starts_on: 1,
            launch_at_login: false,
            global_shortcut: "CommandOrControl+Shift+T".into(),
            show_tray_progress: true,
            pet_enabled: true,
            pet_style: "chibi".into(),
            floating_pet_mode: "events".into(),
            floating_pet_pos: None,
            auto_check_updates: true,
            hydration_enabled: true,
            hydration_interval_min: 60,
            eye_care_enabled: true,
            eye_care_interval_min: 20,
            pet_message_duration_sec: 4,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AppData {
    pub tasks: Vec<Task>,
    pub day_meta: std::collections::HashMap<String, DayMeta>,
    pub settings: Settings,
    #[serde(default)]
    pub pet_treats: u32,
}

pub fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

pub fn themes_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = data_dir(app)?.join("themes");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

pub fn data_file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("tasks.json"))
}

pub fn read_data(app: &AppHandle) -> AppData {
    let Ok(path) = data_file(app) else {
        return AppData::default();
    };
    let Ok(contents) = fs::read_to_string(path) else {
        return AppData::default();
    };
    serde_json::from_str::<AppData>(&contents).unwrap_or_default()
}

pub fn write_data(app: &AppHandle, data: &AppData) -> Result<(), String> {
    let path = data_file(app)?;
    let tmp = path.with_extension("json.tmp");
    let json = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

pub fn read_custom_themes(app: &AppHandle) -> Vec<serde_json::Value> {
    let Ok(dir) = themes_dir(app) else {
        return vec![];
    };
    let Ok(entries) = fs::read_dir(dir) else {
        return vec![];
    };
    let mut out = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) == Some("json") {
            if let Ok(raw) = fs::read_to_string(&path) {
                if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
                    if val.get("id").is_some() && val.get("colors").is_some() {
                        out.push(val);
                    }
                }
            }
        }
    }
    out
}

pub fn open_folder(path: PathBuf) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn open_url(url: &str) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Only http/https URLs are supported".into());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(url)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn open_url_rejects_non_http_schemes() {
        assert!(open_url("javascript:alert(1)").is_err());
        assert!(open_url("file:///etc/passwd").is_err());
        assert!(open_url("ftp://example.com/file").is_err());
        assert!(open_url("data:text/html,hi").is_err());
        assert!(open_url("").is_err());
    }

    #[test]
    fn settings_default_enables_pet_and_auto_updates() {
        let s = Settings::default();
        assert!(s.auto_check_updates);
        assert!(s.pet_enabled);
        assert_eq!(s.pet_style, "chibi");
        assert_eq!(s.floating_pet_mode, "events");
        assert_eq!(s.pet_message_duration_sec, 4);
    }

    #[test]
    fn app_data_deserializes_legacy_json_without_new_fields() {
        let legacy = r#"{
            "tasks": [{
                "id": "1",
                "title": "Old task",
                "date": "2026-12-31",
                "time": null,
                "completed": false,
                "completedAt": null,
                "carryCount": 0,
                "originalDate": "2026-12-31",
                "createdAt": "2026-12-31T00:00:00Z"
            }],
            "dayMeta": {},
            "settings": {
                "themeId": "midnight-ink",
                "autoSystemTheme": false,
                "morningDigestEnabled": true,
                "morningDigestTime": "09:00",
                "eveningSweepEnabled": true,
                "eveningSweepTime": "20:00",
                "soundEnabled": true,
                "weekStartsOn": 1,
                "launchAtLogin": false,
                "globalShortcut": "CommandOrControl+Shift+T",
                "showTrayProgress": true
            }
        }"#;

        let parsed: AppData = serde_json::from_str(legacy).expect("legacy JSON should parse");
        assert_eq!(parsed.tasks.len(), 1);
        assert_eq!(parsed.pet_treats, 0);
        assert!(!parsed.tasks[0].treat_awarded);
        assert!(parsed.tasks[0].recurrence.is_none());
        assert!(parsed.settings.pet_enabled);
        assert_eq!(parsed.settings.pet_style, "chibi");
        assert_eq!(parsed.settings.floating_pet_mode, "events");
        assert_eq!(parsed.settings.pet_message_duration_sec, 4);
        assert!(parsed.settings.auto_check_updates);
    }
}
