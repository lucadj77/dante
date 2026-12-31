//! Signing in to Google for the sync with Drive, in the app: the person signs in in their
//! browser, Google sends the code back to a port on 127.0.0.1 (loopback with PKCE), and the
//! refresh token stays in the Windows keychain, or in a file in Dante's data folder on macOS and Linux.
//! The client secret of a desktop app is not secret for Google; it comes from CI at build time.

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::sync::Mutex;
use std::time::{Duration, Instant};

const CLIENT_ID: &str = "210527771573-na1h5utf70c3gsuon2c1h067734urrh4.apps.googleusercontent.com";
const CLIENT_SECRET: Option<&str> = option_env!("GOOGLE_CLIENT_SECRET");
const SCOPE: &str = "https://www.googleapis.com/auth/drive.file";
const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const KEYRING_SERVICE: &str = "Dante";
const KEYRING_USER: &str = "google-drive";

static ACCESS: Mutex<Option<(String, Instant)>> = Mutex::new(None);

#[derive(Deserialize)]
struct TokenReply {
    access_token: String,
    expires_in: Option<u64>,
    refresh_token: Option<String>,
}

fn random(n: usize) -> Result<String, String> {
    let mut bytes = vec![0u8; n];
    getrandom::fill(&mut bytes).map_err(|e| e.to_string())?;
    Ok(URL_SAFE_NO_PAD.encode(bytes))
}

fn secret() -> Result<&'static str, String> {
    CLIENT_SECRET.filter(|s| !s.is_empty()).ok_or_else(|| "This build of Dante cannot sign in to Google".to_string())
}

// The refresh token: Credential Manager on Windows, a file only Dante reads on macOS and Linux.
// Not the keychain on macOS: Dante is not signed with an Apple Developer ID, so macOS ties the
// keychain permission to the fingerprint of each build and asked for the password after every
// update, even after "Always Allow".
#[cfg(target_os = "windows")]
mod store {
    fn entry() -> Result<keyring::Entry, String> {
        keyring::Entry::new(super::KEYRING_SERVICE, super::KEYRING_USER).map_err(|e| e.to_string())
    }
    pub fn get(_app: &tauri::AppHandle) -> Option<String> {
        entry().ok()?.get_password().ok()
    }
    pub fn set(_app: &tauri::AppHandle, token: &str) -> Result<(), String> {
        entry()?.set_password(token).map_err(|e| e.to_string())
    }
    pub fn clear(_app: &tauri::AppHandle) {
        if let Ok(e) = entry() {
            let _ = e.delete_credential();
        }
    }
}

#[cfg(not(target_os = "windows"))]
mod store {
    use tauri::Manager;
    fn dir(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
        app.path().app_data_dir().ok()
    }
    fn path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
        Some(dir(app)?.join("google-token"))
    }
    fn read(app: &tauri::AppHandle) -> Option<String> {
        std::fs::read_to_string(path(app)?).ok().filter(|s| !s.is_empty())
    }
    pub fn get(app: &tauri::AppHandle) -> Option<String> {
        read(app).or_else(|| migrate(app))
    }
    pub fn set(app: &tauri::AppHandle, token: &str) -> Result<(), String> {
        use std::os::unix::fs::OpenOptionsExt;
        let p = path(app).ok_or("No data folder")?;
        std::fs::create_dir_all(p.parent().unwrap()).map_err(|e| e.to_string())?;
        let mut f = std::fs::OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .mode(0o600)
            .open(p)
            .map_err(|e| e.to_string())?;
        std::io::Write::write_all(&mut f, token.as_bytes()).map_err(|e| e.to_string())
    }
    pub fn clear(app: &tauri::AppHandle) {
        if let Some(p) = path(app) {
            let _ = std::fs::remove_file(p);
        }
        #[cfg(target_os = "macos")]
        if let Ok(e) = keychain() {
            let _ = e.delete_credential();
        }
    }

    #[cfg(target_os = "macos")]
    fn keychain() -> Result<keyring::Entry, keyring::Error> {
        keyring::Entry::new(super::KEYRING_SERVICE, super::KEYRING_USER)
    }

    /// Up to Dante 1.4.0-beta.1 the token was in the macOS keychain: read it there one last
    /// time (macOS asks for the password once more) and move it to the file. Tried only once,
    /// so a Mac without the old entry never touches the keychain again.
    #[cfg(target_os = "macos")]
    fn migrate(app: &tauri::AppHandle) -> Option<String> {
        let marker = dir(app)?.join("google-token-moved");
        if marker.exists() {
            return None;
        }
        let token = keychain().ok()?.get_password().ok().filter(|s| !s.is_empty());
        if let Some(t) = &token {
            set(app, t).ok()?;
        }
        let _ = std::fs::write(&marker, b"");
        token
    }

    #[cfg(not(target_os = "macos"))]
    fn migrate(_app: &tauri::AppHandle) -> Option<String> {
        None
    }
}

fn remember(reply: &TokenReply) -> String {
    let lasts = Duration::from_secs(reply.expires_in.unwrap_or(3600).saturating_sub(60));
    *ACCESS.lock().unwrap() = Some((reply.access_token.clone(), Instant::now() + lasts));
    reply.access_token.clone()
}

fn exchange(form: &[(&str, &str)]) -> Result<TokenReply, String> {
    let mut response = ureq::post(TOKEN_URL)
        .config()
        .http_status_as_error(false)
        .build()
        .send_form(form.iter().copied())
        .map_err(|e| e.to_string())?;
    let status = response.status().as_u16();
    let text = response.body_mut().read_to_string().map_err(|e| e.to_string())?;
    if status != 200 {
        return Err(format!("Google {status}: {text}"));
    }
    serde_json::from_str(&text).map_err(|e| e.to_string())
}

/// Reads the code and state from the first request that reaches the port, and answers it.
fn wait_for_code(listener: &TcpListener) -> Result<(String, String), String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let deadline = Instant::now() + Duration::from_secs(300);
    loop {
        match listener.accept() {
            Ok((mut stream, _)) => {
                stream.set_nonblocking(false).map_err(|e| e.to_string())?;
                let mut line = String::new();
                BufReader::new(&stream).read_line(&mut line).map_err(|e| e.to_string())?;
                let target = line.split_whitespace().nth(1).unwrap_or("");
                let query = target.split_once('?').map(|(_, q)| q).unwrap_or("");
                let get = |key: &str| {
                    query
                        .split('&')
                        .filter_map(|kv| kv.split_once('='))
                        .find(|(k, _)| *k == key)
                        .map(|(_, v)| v.replace("%2F", "/").replace("%2f", "/"))
                };
                let (code, state, error) = (get("code"), get("state"), get("error"));
                if code.is_none() && error.is_none() {
                    // The browser asking for a favicon or similar: wait for the real one.
                    let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    continue;
                }
                let page = if code.is_some() {
                    "<p style=\"font:18px system-ui;margin:3em;text-align:center\">Dante \u{e8} collegato a Google Drive. Puoi chiudere questa finestra.<br>Dante is connected to Google Drive. You can close this window.</p>"
                } else {
                    "<p style=\"font:18px system-ui;margin:3em;text-align:center\">Accesso annullato. / Sign-in cancelled.</p>"
                };
                let _ = write!(
                    stream,
                    "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    page.len(),
                    page
                );
                return match (code, state) {
                    (Some(c), Some(s)) => Ok((c, s)),
                    _ => Err("cancelled".into()),
                };
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                if Instant::now() > deadline {
                    return Err("cancelled".into());
                }
                std::thread::sleep(Duration::from_millis(150));
            }
            Err(e) => return Err(e.to_string()),
        }
    }
}

#[tauri::command]
pub async fn google_sign_in(app: tauri::AppHandle) -> Result<(), String> {
    let secret = secret()?;
    tauri::async_runtime::spawn_blocking(move || {
        let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
        let redirect = format!("http://127.0.0.1:{}", listener.local_addr().map_err(|e| e.to_string())?.port());
        let verifier = random(48)?;
        let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
        let state = random(16)?;
        let url = format!(
            "https://accounts.google.com/o/oauth2/v2/auth?client_id={CLIENT_ID}&redirect_uri={}&response_type=code&scope={}&code_challenge={challenge}&code_challenge_method=S256&state={state}&access_type=offline&prompt=consent",
            redirect.replace(':', "%3A").replace('/', "%2F"),
            SCOPE.replace(':', "%3A").replace('/', "%2F"),
        );
        tauri_plugin_opener::open_url(url, None::<&str>).map_err(|e| e.to_string())?;
        let (code, got_state) = wait_for_code(&listener)?;
        if got_state != state {
            return Err("Google sign-in: the answer does not match the request".into());
        }
        let reply = exchange(&[
            ("code", &code),
            ("client_id", CLIENT_ID),
            ("client_secret", secret),
            ("redirect_uri", &redirect),
            ("grant_type", "authorization_code"),
            ("code_verifier", &verifier),
        ])?;
        let refresh = reply.refresh_token.clone().ok_or("Google did not give a refresh token")?;
        store::set(&app, &refresh)?;
        remember(&reply);
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn google_connected(app: tauri::AppHandle) -> bool {
    store::get(&app).is_some()
}

#[tauri::command]
pub async fn google_token(app: tauri::AppHandle, renew: bool) -> Result<String, String> {
    if !renew {
        if let Some((token, until)) = ACCESS.lock().unwrap().clone() {
            if until > Instant::now() {
                return Ok(token);
            }
        }
    }
    let secret = secret()?;
    let refresh = store::get(&app).ok_or("not signed in")?;
    tauri::async_runtime::spawn_blocking(move || {
        let reply = exchange(&[
            ("refresh_token", &refresh),
            ("client_id", CLIENT_ID),
            ("client_secret", secret),
            ("grant_type", "refresh_token"),
        ]);
        match reply {
            Ok(r) => Ok(remember(&r)),
            Err(e) if e.contains("invalid_grant") => {
                // Revoked from the Google account, or expired: the person signs in again.
                store::clear(&app);
                Err("not signed in".into())
            }
            Err(e) => Err(e),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn google_sign_out(app: tauri::AppHandle) -> Result<(), String> {
    let refresh = store::get(&app);
    store::clear(&app);
    *ACCESS.lock().unwrap() = None;
    if let Some(token) = refresh {
        let _ = tauri::async_runtime::spawn_blocking(move || {
            ureq::post("https://oauth2.googleapis.com/revoke").send_form([("token", token.as_str())])
        })
        .await;
    }
    Ok(())
}
