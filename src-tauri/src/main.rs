#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde_json::{json, Value};
use std::{sync::Mutex, time::Duration};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
static WRITE: Mutex<()> = Mutex::new(());
type Reply = Result<Value, String>;
fn vault() -> Result<keyring::Entry, String> {
    keyring::Entry::new("vn.evrima.overlay", "IslePilot").map_err(|e| e.to_string())
}
fn call(token: &str, path: &str, body: Option<Value>) -> Reply {
    let url = format!("https://islepilot.eu/api/overlay/{path}");
    let c = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(12))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|e| e.to_string())?;
    let req = match body {
        Some(b) => c.post(url).json(&b),
        None => c.get(url),
    };
    let r = req
        .bearer_auth(token)
        .send()
        .map_err(|_| "Mất kết nối IslePilot")?;
    if !r.status().is_success() {
        return Err(format!("IslePilot HTTP {}", r.status()));
    }
    let v: Value = r.json().map_err(|_| "Phản hồi không hợp lệ")?;
    if v["success"] == false || v["ok"] == false || v["error"].is_string() {
        return Err(v["error"].as_str().unwrap_or("Server từ chối").to_string());
    }
    Ok(v)
}
fn valid_id(s: &str) -> bool {
    !s.is_empty()
        && s.len() < 160
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}
fn request(op: String, data: Value) -> Reply {
    let entry = vault()?;
    if op == "logout" {
        return match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(json!(true)),
            Err(e) => Err(e.to_string()),
        };
    }
    let token = entry.get_password().map_err(|_| "Hãy đăng nhập Steam")?;
    if matches!(op.as_str(), "me" | "map" | "garage") {
        return call(&token, &op, None);
    }
    let _guard = WRITE.try_lock().map_err(|_| "Gara đang bận")?;
    let me = call(&token, "me", None)?;
    if me["online"] != true
        || !me["server"].is_string()
        || me["server"] != data["server"]
        || me["species"] != data["species"]
        || me["steamId"] != data["steamId"]
    {
        return Err("Hồ sơ đã thay đổi. Hãy tải lại.".into());
    }
    let id = data["id"].as_str().unwrap_or("");
    let (path, body) = match op.as_str() {
        "park" => ("garage/park".into(), json!({"step":"start"})),
        "rename"
            if valid_id(id)
                && data["name"]
                    .as_str()
                    .is_some_and(|n| !n.trim().is_empty() && n.len() <= 100) =>
        {
            (format!("garage/{id}/rename"), json!({"name":data["name"]}))
        }
        "sell" | "restore" if valid_id(id) => (format!("garage/{id}/{op}"), json!({})),
        _ => return Err("Lệnh không hợp lệ".into()),
    };
    let result = call(&token, &path, Some(body))?;
    if result["commandId"].is_null() {
        return Ok(result);
    }
    let cmd = result["commandId"]
        .as_str()
        .filter(|s| valid_id(s))
        .ok_or("Cần tải lại gara")?;
    for _ in 0..40 {
        std::thread::sleep(Duration::from_millis(1500));
        let v = call(&token, &format!("garage/status?id={cmd}"), None)?;
        match v["status"].as_str() {
            Some("done") => return Ok(v),
            Some("failed") => return Err("Thao tác thất bại".into()),
            _ => {}
        }
    }
    Err("Chưa xác định kết quả, hãy tải lại gara".into())
}
#[tauri::command]
async fn api(op: String, data: Value) -> Reply {
    tauri::async_runtime::spawn_blocking(move || request(op, data))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn login(app: AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("steam") {
        return w.set_focus().map_err(|e| e.to_string());
    }
    let h = app.clone();
    WebviewWindowBuilder::new(
        &app,
        "steam",
        WebviewUrl::External(
            "https://islepilot.eu/api/overlay/auth/steam"
                .parse()
                .unwrap(),
        ),
    )
    .title("Steam · IslePilot")
    .inner_size(580., 720.)
    .always_on_top(true)
    .on_navigation(move |url| {
        if url.scheme() == "isle-overlay" {
            if let Some((_, t)) = url.query_pairs().find(|(k, _)| k == "token") {
                let a = h.clone();
                let token = t.into_owned();
                std::thread::spawn(move || {
                    let ok = call(&token, "me", None).is_ok()
                        && vault().is_ok_and(|e| e.set_password(&token).is_ok());
                    if let Some(w) = a.get_webview_window("steam") {
                        let _ = w.close();
                    }
                    let _ = a.emit_to("main", "auth-result", ok);
                });
            }
            return false;
        }
        url.scheme() == "https"
            && url.host_str().is_some_and(|d| {
                ["islepilot.eu", "steamcommunity.com", "steampowered.com"]
                    .iter()
                    .any(|base| d == *base || d.ends_with(&format!(".{base}")))
            })
    })
    .build()
    .map_err(|e| e.to_string())?;
    Ok(())
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![login, api])
        .run(tauri::generate_context!())
        .expect("Evrima");
}
