#[cfg(not(mobile))]
mod active_app;
#[cfg(not(mobile))]
mod ai_usage;
mod pet_renderer;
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
    Emitter, LogicalPosition, WebviewUrl, WebviewWindowBuilder, WindowEvent,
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
const PET_WIN_W: f64 = 240.0;
#[cfg(not(mobile))]
const PET_WIN_H: f64 = 110.0;

#[cfg(not(mobile))]
fn position_pet_window(app: &AppHandle, window: &tauri::WebviewWindow) {
    if let Ok(guard) = app.state::<AppState>().data.lock() {
        if let Some(saved) = &guard.settings.floating_pet_pos {
            let _ = window.set_position(LogicalPosition::new(saved.x, saved.y));
            return;
        }
    }
    let monitor = app
        .primary_monitor()
        .ok()
        .flatten()
        .or_else(|| window.current_monitor().ok().flatten());
    if let Some(m) = monitor {
        let scale = m.scale_factor();
        let pos = m.position();
        let size = m.size();
        let mx = pos.x as f64 / scale;
        let my = pos.y as f64 / scale;
        let mw = size.width as f64 / scale;
        let mh = size.height as f64 / scale;
        let x = (mx + mw - PET_WIN_W - 14.0).max(mx);
        #[cfg(target_os = "macos")]
        let y = my + 30.0;
        #[cfg(not(target_os = "macos"))]
        let y = (my + mh - PET_WIN_H - 54.0).max(my);
        let _ = window.set_position(LogicalPosition::new(x, y));
    }
}

#[tauri::command]
fn save_floating_pet_position(
    #[allow(unused_variables)] app: AppHandle,
    #[allow(unused_variables)] state: State<'_, AppState>,
    #[allow(unused_variables)] x: f64,
    #[allow(unused_variables)] y: f64,
) -> Result<(), String> {
    #[cfg(not(mobile))]
    {
        let snapshot = {
            let mut cached = state.data.lock().map_err(|e| e.to_string())?;
            cached.settings.floating_pet_pos = Some(store::PetPosition { x, y });
            cached.clone()
        };
        store::write_data(&app, &snapshot)?;
    }
    Ok(())
}

#[tauri::command]
fn get_ai_tools_status(#[allow(unused_variables)] force: Option<bool>) -> Vec<serde_json::Value> {
    #[cfg(not(mobile))]
    {
        return ai_usage::fetch_active_quotas(force.unwrap_or(false))
            .into_iter()
            .filter_map(|item| serde_json::to_value(item).ok())
            .collect();
    }
    #[cfg(mobile)]
    {
        vec![]
    }
}

#[tauri::command]
fn render_pet_frame(pose: String, frame: u8, scale: Option<u32>) -> pet_renderer::RenderedPetFrame {
    let parsed_pose = pet_renderer::Pose::from_str(&pose);
    let safe_scale = scale.unwrap_or(2).clamp(1, 6);
    let buf = pet_renderer::render_pet_bgra(parsed_pose, frame, safe_scale);
    pet_renderer::RenderedPetFrame {
        width: buf.width,
        height: buf.height,
        grid_cells: pet_renderer::GRID_CELLS,
        rgba: buf.to_rgba(),
    }
}

#[cfg(not(mobile))]
pub fn show_floating_pet(app: &AppHandle, message: &str, pose: &str, _duration_ms: u64) {
    let (pet_enabled, mode, style, duration_sec) = app
        .state::<AppState>()
        .data
        .lock()
        .map(|d| {
            (
                d.settings.pet_enabled,
                d.settings.floating_pet_mode.clone(),
                d.settings.pet_style.clone(),
                d.settings.pet_message_duration_sec.clamp(1, 15),
            )
        })
        .unwrap_or((true, "events".into(), "chibi".into(), 4));

    if !pet_enabled || mode == "off" || active_app::is_fullscreen_active() {
        return;
    }

    let duration_ms = (duration_sec as u64) * 1000;
    if let Some(window) = app.get_webview_window("pet") {
        position_pet_window(app, &window);
        let _ = window.show();
        let _ = app.emit_to(
            "pet",
            "kday://pet-event",
            serde_json::json!({
                "message": message,
                "pose": pose,
                "durationMs": duration_ms,
                "style": style,
                "mode": mode,
            }),
        );
    }
}

#[tauri::command]
fn trigger_floating_pet(
    #[allow(unused_variables)] app: AppHandle,
    #[allow(unused_variables)] message: String,
    #[allow(unused_variables)] pose: String,
    #[allow(unused_variables)] duration_ms: u64,
) {
    #[cfg(not(mobile))]
    show_floating_pet(&app, &message, &pose, duration_ms);
}

#[tauri::command]
fn hide_floating_pet(#[allow(unused_variables)] app: AppHandle) {
    #[cfg(not(mobile))]
    {
        let keep_visible = app
            .state::<AppState>()
            .data
            .lock()
            .map(|d| d.settings.pet_enabled && d.settings.floating_pet_mode == "always")
            .unwrap_or(false);
        if keep_visible {
            return;
        }
        if let Some(window) = app.get_webview_window("pet") {
            let _ = window.hide();
        }
    }
}

#[tauri::command]
fn open_main_from_pet(#[allow(unused_variables)] app: AppHandle) {
    #[cfg(not(mobile))]
    {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.move_window(Position::TrayCenter);
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}

#[tauri::command]
fn sync_floating_pet(
    #[allow(unused_variables)] app: AppHandle,
    #[allow(unused_variables)] mode: String,
    #[allow(unused_variables)] pet_enabled: bool,
    #[allow(unused_variables)] pet_style: String,
    #[allow(unused_variables)] duration_sec: Option<u32>,
) {
    #[cfg(not(mobile))]
    {
        let _ = app.emit_to(
            "pet",
            "kday://pet-settings",
            serde_json::json!({
                "mode": mode,
                "petEnabled": pet_enabled,
                "style": pet_style,
                "durationSec": duration_sec.unwrap_or(4).clamp(1, 15),
            }),
        );
        if let Some(window) = app.get_webview_window("pet") {
            if pet_enabled && mode == "always" && !active_app::is_fullscreen_active() {
                position_pet_window(&app, &window);
                let _ = window.show();
            } else if !pet_enabled || mode == "off" || active_app::is_fullscreen_active() {
                let _ = window.hide();
            }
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
            update_tray_progress,
            trigger_floating_pet,
            hide_floating_pet,
            open_main_from_pet,
            sync_floating_pet,
            save_floating_pet_position,
            get_ai_tools_status,
            render_pet_frame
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

                // Create independent floating Bagira overlay window (Windows & macOS)
                let pet_window = WebviewWindowBuilder::new(
                    app,
                    "pet",
                    WebviewUrl::App("index.html?mode=pet".into()),
                )
                .title("Bagira")
                .inner_size(PET_WIN_W, PET_WIN_H)
                .transparent(true)
                .decorations(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .resizable(false)
                .shadow(false)
                .focused(false)
                .visible(false)
                .build()?;
                position_pet_window(app.handle(), &pet_window);
                if initial_data.settings.pet_enabled
                    && initial_data.settings.floating_pet_mode == "always"
                {
                    let _ = pet_window.show();
                }

                // Register default global quick-add shortcut (ignore error if already bound)
                let _ = app
                    .global_shortcut()
                    .register(initial_data.settings.global_shortcut.as_str());

                // Start background notification scheduler & active app watcher
                scheduler::start_scheduler(app.handle().clone());
                active_app::start_watcher(app.handle().clone());
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running k.day");
}
