use std::{
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Child, Command},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use tauri_plugin_opener::OpenerExt;

mod seal;
static PASS: AtomicBool = AtomicBool::new(false);
static SERVICE: Mutex<Option<Child>> = Mutex::new(None);
fn directory() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap()).join("YoungDaSickPlayer")
}

#[tauri::command]
fn connection(app: AppHandle) -> Result<String, String> {
    let mut service = SERVICE.lock().map_err(|_| "service")?;
    if std::net::TcpStream::connect("127.0.0.1:17863").is_err() {
        if let Some(child) = service.as_mut() {
            if child.try_wait().ok().flatten().is_none() {
                return Err("starting".into());
            }
        }
        let backend = app
            .path()
            .resource_dir()
            .map_err(|_| "resources")?
            .join("backend/server.mjs");
        let node = PathBuf::from(std::env::var_os("ProgramFiles").ok_or("Windows")?)
            .join("nodejs/node.exe");
        *service = Some(
            Command::new(node)
                .arg(backend)
                .creation_flags(0x08000000)
                .spawn()
                .map_err(|_| "Node.js 26")?,
        );
        return Err("starting".into());
    }
    let sealed = std::fs::read(directory().join("desktop.bin")).map_err(|_| "key")?;
    String::from_utf8(seal::dpapi_unprotect(&sealed)?).map_err(|_| "key".into())
}
#[tauri::command]
fn browse(app: AppHandle, url: String) -> Result<(), String> {
    if url != "https://1.sdvn.org/garage"
        && url != "https://1.sdvn.org/me"
        && !url.starts_with("https://steamcommunity.com/openid/login?")
    {
        return Err("URL".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|_| "browser".into())
}
fn reveal(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_ignore_cursor_events(false);
        PASS.store(false, Ordering::SeqCst);
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        let _ = w.emit("pass", false);
    }
}
#[tauri::command]
fn bindings(app: AppHandle, keys: Vec<String>) -> Result<(), String> {
    if keys.len() != 3 {
        return Err("keys".into());
    }
    let mut list = Vec::new();
    for key in keys {
        let n = key
            .strip_prefix('F')
            .and_then(|s| s.parse::<u8>().ok())
            .ok_or("F1–F12")?;
        let sc = key.parse::<Shortcut>().map_err(|_| "key")?;
        if !(1..=12).contains(&n) || list.contains(&sc) {
            return Err("F1–F12".into());
        }
        list.push(sc)
    }
    let manager = app.global_shortcut();
    manager.unregister_all().map_err(|_| "unregister")?;
    for (i, key) in list.into_iter().enumerate() {
        manager
            .on_shortcut(key, move |app, _, e| {
                if e.state() != ShortcutState::Pressed {
                    return;
                }
                if let Some(w) = app.get_webview_window("main") {
                    match i {
                        0 if w.is_visible().unwrap_or(false) => {
                            let _ = w.hide();
                        }
                        1 => {
                            let next = !PASS.load(Ordering::SeqCst);
                            if w.set_ignore_cursor_events(next).is_ok() {
                                PASS.store(next, Ordering::SeqCst);
                                let _ = w.emit("pass", next);
                            }
                        }
                        2 => {
                            reveal(app);
                            let _ = w.emit("garage", ());
                        }
                        _ => reveal(app),
                    }
                }
            })
            .map_err(|_| key.to_string())?;
    }
    Ok(())
}
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| reveal(app)))
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::POSITION
                        | tauri_plugin_window_state::StateFlags::SIZE,
                )
                .build(),
        )
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![connection, browse, bindings])
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "YoungDaSick", true, None::<&str>)?;
            let exit = MenuItem::with_id(app, "exit", "Exit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &exit])?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .on_menu_event(|app, event| {
                    if event.id.as_ref() == "exit" {
                        app.exit(0)
                    } else {
                        reveal(app)
                    }
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|w, e| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                let _ = w.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("YoungDaSick startup")
        .run(|_, event| {
            if let tauri::RunEvent::Exit = event {
                if let Ok(mut s) = SERVICE.lock() {
                    if let Some(mut c) = s.take() {
                        let _ = c.kill();
                        let _ = c.wait();
                    }
                }
            }
        });
}
