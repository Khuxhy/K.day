#[cfg(not(mobile))]
mod scheduler;
mod store;
#[cfg(not(mobile))]
mod tray_icon;

use store::{AppData, AppState};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

#[cfg(not(mobile))]
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, WindowEvent,
};
#[cfg(not(mobile))]
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
#[cfg(not(mobile))]
use tauri_plugin_positioner::{Position, WindowExt};

#[tauri::command]
fn load_data(state: State<'_, AppState>) -> AppData {
    state.data.lock().map(|d| d.clone()).unwrap_or_default()
}

#[tauri::command]
fn save_data(app: AppHandle, state: State<'_, AppState>, data: AppData) -> Result<(), String> {
    store::write_data(&app, &data)?;
    if let Ok(mut cached) = state.data.lock() {
        *cached = data;
    }
    Ok(())
}

#[tauri::command]
fn load_custom_themes(app: AppHandle) -> Vec<serde_json::Value> {
    store::read_custom_themes(&app)
}

#[tauri::command]
fn open_data_folder(app: AppHandle) -> Result<(), String> {
    let dir = store::data_dir(&app)?;
    store::open_folder(dir)
}

#[tauri::command]
fn open_themes_folder(app: AppHandle) -> Result<(), String> {
    let dir = store::themes_dir(&app)?;
    store::open_folder(dir)
}

#[tauri::command]
fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    store::open_url(&url)
}

#[tauri::command]
fn update_tray_progress(
    #[allow(unused_variables)] app: AppHandle,
    #[allow(unused_variables)] state: State<'_, AppState>,
    #[allow(unused_variables)] done: usize,
    #[allow(unused_variables)] total: usize,
    #[allow(unused_variables)] show_progress: bool,
) {
    #[cfg(not(mobile))]
    {
        let next = (done, total, show_progress);
        if let Ok(mut last) = state.last_tray_state.lock() {
            if *last == Some(next) {
                return;
            }
            *last = Some(next);
        }
        if let Some(tray) = app.tray_by_id("kday-tray") {
            let icon = tray_icon::render_tray_icon(done, total, show_progress);
            let _ = tray.set_icon(Some(icon));
            let tooltip = if total == 0 {
                "k.day — Clear skies today".to_string()
            } else {
                let left = total.saturating_sub(done);
                format!("k.day — {done}/{total} done ({left} left)")
            };
            let _ = tray.set_tooltip(Some(tooltip));
        }
    }
}

#[cfg(not(mobile))]
fn toggle_popover(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_visible().unwrap_or(false) {
            let _ = window.hide();
        } else {
            let _ = window.move_window(Position::TrayCenter);
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_notification::init());

    #[cfg(not(mobile))]
    let builder = builder
        .plugin(tauri_plugin_positioner::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        toggle_popover(app);
                        let _ = app.emit("kday://focus-input", ());
                    }
                })
                .build(),
        );

    builder
        .invoke_handler(tauri::generate_handler![
            load_data,
            save_data,
            load_custom_themes,
            open_data_folder,
            open_themes_folder,
            get_app_version,
            open_external_url,
            update_tray_progress
        ])
        .setup(|#[allow(unused_variables)] app| {
            let initial_data = store::read_data(app.handle());
            app.manage(AppState {
                data: Mutex::new(initial_data.clone()),
                #[cfg(not(mobile))]
                last_tray_state: Mutex::new(None),
            });

            #[cfg(not(mobile))]
            {
                // Hide Dock icon on macOS so k.day lives purely in the menu bar
                #[cfg(target_os = "macos")]
                app.set_activation_policy(tauri::ActivationPolicy::Accessory);

                // Tray right-click menu
                let open_item = MenuItem::with_id(app, "open", "Open k.day", true, None::<&str>)?;
                let quit_item = MenuItem::with_id(app, "quit", "Quit k.day", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

                let initial_icon = tray_icon::render_tray_icon(0, 0, true);
                TrayIconBuilder::with_id("kday-tray")
                    .icon(initial_icon)
                    .icon_as_template(false)
                    .tooltip("k.day")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "open" => toggle_popover(app),
                        "quit" => app.exit(0),
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        tauri_plugin_positioner::on_tray_event(tray.app_handle(), &event);
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            toggle_popover(tray.app_handle());
                        }
                    })
                    .build(app)?;

                // Auto-hide popover when clicking outside
                if let Some(window) = app.get_webview_window("main") {
                    let win_clone = window.clone();
                    window.on_window_event(move |event| {
                        if let WindowEvent::Focused(false) = event {
                            let _ = win_clone.hide();
                        }
                    });
                }

                // Register default global quick-add shortcut (ignore error if already bound)
                let _ = app
                    .global_shortcut()
                    .register(initial_data.settings.global_shortcut.as_str());

                // Start background notification scheduler
                scheduler::start_scheduler(app.handle().clone());
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running k.day");
}
