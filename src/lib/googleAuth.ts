// Signing in to Google for the sync with Drive. Only the drive.file scope: Dante sees the
// files it made, nothing else of the person's Drive.
//   - In the browser: Google Identity Services, which gives an access token for an hour.
//   - In the app: Rust opens the browser, gets the code back on 127.0.0.1 (with PKCE) and
//     keeps the refresh token in the system's keychain (src-tauri/src/google.rs).

import { invoke } from "@tauri-apps/api/core";
import { WEB_BUILD } from "./build";
import type { TokenSource } from "./core/sync/drive";

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
/** The ids of Dante's Google clients: public by design, the secret of the app's stays in CI. */
export const WEB_CLIENT_ID = "210527771573-t8214hjd6rnf9r50h3r935044f1ligpd.apps.googleusercontent.com";

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}
interface TokenClient {
  requestAccessToken(overrides?: { prompt?: string }): void;
}
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(config: {
            client_id: string;
            scope: string;
            callback: (r: TokenResponse) => void;
            error_callback?: (e: { type: string }) => void;
          }): TokenClient;
          revoke(token: string, done?: () => void): void;
        };
      };
    };
  }
}

let script: Promise<void> | undefined;
function loadGis(): Promise<void> {
  script ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      script = undefined;
      reject(new Error("Google sign-in could not be loaded"));
    };
    document.head.append(s);
  });
  return script;
}

const SIGNED_IN = "dante.google.signedIn";
/** The last access token and when it expires: it lasts an hour, and Dante may be closed and opened meanwhile. */
const TOKEN = "dante.google.token";
let web: { token: string; expires: number } | undefined = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(TOKEN) ?? "null");
    return kept && typeof kept.token === "string" && kept.expires > Date.now() ? kept : undefined;
  } catch {
    return undefined;
  }
})();

async function webToken(prompt: string): Promise<string> {
  // Safari opens Google's window only right after a tap: with the script already there, the
  // request goes out before anything else waits.
  if (!window.google) await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: WEB_CLIENT_ID,
      scope: DRIVE_SCOPE,
      callback: (r) => {
        if (!r.access_token) return reject(new Error(r.error ?? "Google sign-in failed"));
        web = { token: r.access_token, expires: Date.now() + ((r.expires_in ?? 3600) - 60) * 1000 };
        localStorage.setItem(SIGNED_IN, "1");
        localStorage.setItem(TOKEN, JSON.stringify(web));
        resolve(r.access_token);
      },
      error_callback: (e) => reject(new Error(e.type === "popup_closed" ? "cancelled" : `Google sign-in: ${e.type}`)),
    });
    client.requestAccessToken({ prompt });
  });
}

/** Loads Google's script ahead, so that a tap can open its window at once. */
export function prepareGoogle(): void {
  if (WEB_BUILD) void loadGis().catch(() => {});
}

/** Whether the person has connected Google on this device (they may still have to confirm). */
export async function googleConnected(): Promise<boolean> {
  if (WEB_BUILD) return localStorage.getItem(SIGNED_IN) === "1";
  return invoke<boolean>("google_connected");
}

/** Signs in, opening Google's page; call it from a click, or the browser blocks the window. */
export async function googleSignIn(): Promise<void> {
  if (WEB_BUILD) await webToken("consent");
  else await invoke("google_sign_in");
}

export async function googleSignOut(): Promise<void> {
  if (WEB_BUILD) {
    if (web) window.google?.accounts.oauth2.revoke(web.token);
    web = undefined;
    localStorage.removeItem(SIGNED_IN);
    localStorage.removeItem(TOKEN);
  } else await invoke("google_sign_out");
}

/** Access tokens for Drive; with `renew` a new one even if the last has not expired. */
export const googleToken: TokenSource = async (renew = false) => {
  if (WEB_BUILD) {
    if (!renew && web && web.expires > Date.now()) return web.token;
    return webToken("");
  }
  return invoke<string>("google_token", { renew });
};

/** Google's window would be needed, and only a click may open it: the sync waits for one. */
export class NeedsSignIn extends Error {}

/** Like googleToken, but never opens Google's window: for the syncs Dante starts by itself. */
export const googleQuietToken: TokenSource = async (renew = false) => {
  if (WEB_BUILD) {
    if (!renew && web && web.expires > Date.now()) return web.token;
    throw new NeedsSignIn("Google needs a click");
  }
  return invoke<string>("google_token", { renew });
};
