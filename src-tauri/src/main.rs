#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde_json::{json, Value};
use std::{fs::OpenOptions, io::Write, sync::Mutex, time::Duration};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
static WRITE: Mutex<()> = Mutex::new(());
type Reply = Result<Value, String>;
const OVERLAY_API_VERSION: &str = "2";
fn vault() -> Result<keyring::Entry, String> {
    keyring::Entry::new("vn.evrima.overlay", "IslePilot").map_err(|e| e.to_string())
}
fn auth_log(app: &AppHandle, event: &str, target: Option<&str>) {
    let Ok(dir) = app.path().app_log_dir() else {
        return;
    };
    if std::fs::create_dir_all(&dir).is_err() {
        return;
    }
    let Ok(mut file) = OpenOptions::new()
        .create(true)
        .append(true)
        .open(dir.join("auth.log"))
    else {
        return;
    };
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_secs());
    let _ = writeln!(file, "{timestamp} event={event} {}", target.unwrap_or(""));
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
        .header("Accept", "application/json")
        .header("X-Overlay-Version", OVERLAY_API_VERSION)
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
fn extract_token(candidate: &str) -> Result<(String, Option<String>), String> {
    let value = candidate.trim();
    if value.len() > 8192 {
        return Err("Liên kết hoặc token quá dài".into());
    }
    let (token, sid) = if value.contains("://") {
        let url = reqwest::Url::parse(value).map_err(|_| "Liên kết callback không hợp lệ")?;
        if !matches!(url.scheme(), "isle-overlay" | "theisle-overlay") {
            return Err("Chỉ chấp nhận liên kết callback IslePilot".into());
        }
        let mut token = None;
        let mut sid = None;
        for (key, value) in url.query_pairs() {
            match key.as_ref() {
                "token" => token = Some(value.into_owned()),
                "sid" => sid = Some(value.into_owned()),
                _ => {}
            }
        }
        (token.ok_or("Liên kết không có token")?, sid)
    } else {
        (value.to_string(), None)
    };
    if token.is_empty() || token.len() > 4096 || token.chars().any(char::is_control) {
        return Err("Token có định dạng không hợp lệ".into());
    }
    Ok((token, sid))
}
fn validate_login_token(
    app: &AppHandle,
    token: &str,
    expected_sid: Option<&str>,
) -> Result<(), String> {
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(12))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "Không thể tạo kết nối IslePilot")?;
    let response = match client
        .get("https://islepilot.eu/api/overlay/me")
        .header("Accept", "application/json")
        .header("X-Overlay-Version", OVERLAY_API_VERSION)
        .bearer_auth(token)
        .send()
    {
        Ok(response) => response,
        Err(_) => {
            auth_log(
                app,
                "token_verify_transport_failed",
                Some("endpoint=/api/overlay/me"),
            );
            return Err("Mất kết nối IslePilot".into());
        }
    };
    let status = response.status();
    auth_log(
        app,
        "token_verify_http_status",
        Some(&format!("endpoint=/api/overlay/me status={status}")),
    );
    if status == reqwest::StatusCode::NOT_FOUND {
        auth_log(app, "token_verify_no_server_data", None);
        return Ok(()); // IslePilot returns 404 for a valid account with no server data.
    }
    if status == reqwest::StatusCode::UNAUTHORIZED {
        return Err("IslePilot từ chối token".into());
    }
    if status == reqwest::StatusCode::FORBIDDEN {
        auth_log(
            app,
            "token_verify_client_forbidden",
            Some("endpoint=/api/overlay/me status=403"),
        );
        return Err(
            "IslePilot đang chặn ứng dụng này (403) vì client chưa được công nhận là overlay chính thức. Token chưa được lưu; cần IslePilot cho phép ứng dụng này.".into(),
        );
    }
    if !status.is_success() {
        return Err(format!("IslePilot HTTP {status}"));
    }
    let body: Value = response.json().map_err(|_| {
        auth_log(
            app,
            "token_verify_invalid_json",
            Some("endpoint=/api/overlay/me"),
        );
        "Phản hồi IslePilot không hợp lệ"
    })?;
    if body["success"] == false || body["ok"] == false || body["error"].is_string() {
        return Err("IslePilot từ chối token".into());
    }
    if let Some(sid) = expected_sid {
        if body["steamId"].as_str().is_some_and(|actual| actual != sid) {
            return Err("Steam ID callback không khớp tài khoản trả về từ IslePilot".into());
        }
    }
    Ok(())
}
fn accept_token(app: &AppHandle, token: &str, expected_sid: Option<&str>) -> Result<(), String> {
    validate_login_token(app, token, expected_sid)?;
    vault()?
        .set_password(token)
        .map_err(|_| "Không lưu được token trong Windows Credential Manager".to_string())?;
    auth_log(app, "callback_verified_and_stored", None);
    if let Some(w) = app.get_webview_window("steam") {
        let _ = w.close();
    }
    let _ = app.emit_to("main", "auth-result", "ok");
    Ok(())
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
async fn complete_login(app: AppHandle, candidate: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (token, sid) = extract_token(&candidate)?;
        accept_token(&app, &token, sid.as_deref())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn login(app: AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("steam") {
        auth_log(&app, "login_focus_existing", None);
        return w.set_focus().map_err(|e| e.to_string());
    }
    auth_log(&app, "login_window_open", None);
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
        let keys = url
            .query_pairs()
            .map(|(k, _)| k.into_owned())
            .collect::<Vec<_>>()
            .join(",");
        let target = format!(
            "{}://{}{} query_keys=[{}]",
            url.scheme(),
            url.host_str().unwrap_or(""),
            url.path(),
            keys
        );
        auth_log(&h, "navigation", Some(&target));
        if matches!(url.scheme(), "isle-overlay" | "theisle-overlay") {
            if let Ok((token, sid)) = extract_token(url.as_str()) {
                let a = h.clone();
                std::thread::spawn(move || {
                    if let Err(error) = accept_token(&a, &token, sid.as_deref()) {
                        auth_log(&a, "callback_verification_or_storage_failed", None);
                        let _ = a.emit_to(
                            "main",
                            "auth-result",
                            format!("Không thể hoàn tất đăng nhập: {error}"),
                        );
                    }
                });
            } else {
                auth_log(&h, "callback_missing_token", Some(&target));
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
        .invoke_handler(tauri::generate_handler![login, api, complete_login])
        .run(tauri::generate_context!())
        .expect("Evrima");
}
