use crate::show_floating_pet;
use crate::store::AppState;
use chrono::Local;
use std::collections::HashSet;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};
use tauri_plugin_notification::NotificationExt;

/// Spawns a lightweight background loop that fires:
/// - Morning digest notification ("Your to-do for today: X tasks")
/// - Evening sweep nudge ("X unfinished tasks left from today")
/// - Timed per-task reminders
pub fn start_scheduler(app: AppHandle) {
    std::thread::spawn(move || {
        let mut fired: HashSet<String> = HashSet::new();
        let mut last_date = String::new();
        let mut last_hydration = Instant::now();
        let mut last_eye_care = Instant::now();

        loop {
            let now = Local::now();
            let date_key = now.format("%Y-%m-%d").to_string();
            let time_key = now.format("%H:%M").to_string();

            if date_key != last_date {
                fired.clear();
                last_date = date_key.clone();
            }

            let data = app
                .state::<AppState>()
                .data
                .lock()
                .map(|d| d.clone())
                .unwrap_or_default();
            let today_open: Vec<_> = data
                .tasks
                .iter()
                .filter(|t| !t.completed && t.date.as_deref() == Some(date_key.as_str()))
                .collect();

            // Morning digest
            if data.settings.morning_digest_enabled
                && data.settings.morning_digest_time == time_key
                && fired.insert(format!("morning:{date_key}"))
            {
                let count = today_open.len();
                let body = if count == 0 {
                    "Clear skies today! Nothing scheduled yet.".to_string()
                } else {
                    let preview: Vec<_> = today_open.iter().take(3).map(|t| t.title.as_str()).collect();
                    format!(
                        "{count} task{} today: {}",
                        if count == 1 { "" } else { "s" },
                        preview.join(" · ")
                    )
                };
                let _ = app
                    .notification()
                    .builder()
                    .title("k.day — Your to-do for today")
                    .body(body)
                    .show();
                if count == 0 {
                    show_floating_pet(&app, "clear skies today! nap time -_-", "sleep", 6500);
                } else {
                    show_floating_pet(
                        &app,
                        &format!(
                            "{count} task{} today :3",
                            if count == 1 { "" } else { "s" }
                        ),
                        "sit",
                        6500,
                    );
                }
            }

            // Evening sweep nudge
            if data.settings.evening_sweep_enabled
                && data.settings.evening_sweep_time == time_key
                && !today_open.is_empty()
                && fired.insert(format!("evening:{date_key}"))
            {
                let count = today_open.len();
                let body = format!(
                    "{count} task{} still open. Open k.day to carry forward or wrap up.",
                    if count == 1 { "" } else { "s" }
                );
                let _ = app
                    .notification()
                    .builder()
                    .title("k.day — Evening sweep")
                    .body(body)
                    .show();
                show_floating_pet(
                    &app,
                    &format!(
                        "{count} task{} left — sweep? :3",
                        if count == 1 { "" } else { "s" }
                    ),
                    "loaf",
                    6500,
                );
            }

            // Per-task timed reminders
            for task in today_open {
                if task.time.as_deref() == Some(time_key.as_str())
                    && fired.insert(format!("task:{}:{date_key}:{time_key}", task.id))
                {
                    let _ = app
                        .notification()
                        .builder()
                        .title("k.day reminder")
                        .body(&task.title)
                        .show();
                    show_floating_pet(&app, &format!("reminder: {}", task.title), "jump", 7500);
                }
            }

            // Hydration reminder
            if data.settings.hydration_enabled {
                let mins = data.settings.hydration_interval_min.clamp(5, 360) as u64;
                if last_hydration.elapsed() >= Duration::from_secs(mins * 60) {
                    last_hydration = Instant::now();
                    let _ = app
                        .notification()
                        .builder()
                        .title("k.day — Hydration")
                        .body("Time for a sip of water!")
                        .show();
                    show_floating_pet(&app, "sip some water pls :3", "drink", 6500);
                }
            }

            // Eye care reminder (20-20-20 rule)
            if data.settings.eye_care_enabled {
                let mins = data.settings.eye_care_interval_min.clamp(5, 240) as u64;
                if last_eye_care.elapsed() >= Duration::from_secs(mins * 60) {
                    last_eye_care = Instant::now();
                    let _ = app
                        .notification()
                        .builder()
                        .title("k.day — Eye break")
                        .body("Look 20ft away from your screen for 20 seconds.")
                        .show();
                    show_floating_pet(&app, "look away 20s — rest ur eyes ^_^", "glasses", 6500);
                }
            }

            std::thread::sleep(Duration::from_secs(30));
        }
    });
}
