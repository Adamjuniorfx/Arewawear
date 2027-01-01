/**
 * Push notifications for order and sewing updates (Android app only).
 * Capacitor gives this phone a token from Firebase. The token is saved on the signed-in person's record
 * (collection `devices`), so the server knows where to send. On the website nothing here runs.
 * The sending side is supabase/functions/push-status, which a database trigger calls when a status changes.
 */
import { cloudEnabled, cloudRpc, onBeforeSignOut } from "./cloud";

const TOKEN_KEY = "aw-push-token";

type PluginListener = { remove: () => Promise<void> } | void;
type PushPlugin = {
  checkPermissions: () => Promise<{ receive: string }>;
  requestPermissions: () => Promise<{ receive: string }>;
  register: () => Promise<void>;
  addListener: (event: string, fn: (data: any) => void) => Promise<PluginListener>;
};

let listening = false;
let signedInAs: string | null = null;

/** The native push plugin, when this is the Android app and the plugin is installed. */
function nativePush(): PushPlugin | null {
  if (typeof window === "undefined") return null;
  const cap = (window as any).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.PushNotifications ?? null;
}

function savedToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

function keepToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

/** Saves this phone's token for the person signed in now. If the token changed, the old record is removed first. */
async function saveToken(token: string) {
  const old = savedToken();
  if (old && old !== token) await cloudRpc("release_push_token", { p_token: old }).catch(() => {});
  await cloudRpc("register_push_token", { p_token: token });
  keepToken(token);
}

/** Runs whenever the signed-in person changes. Asks for permission (Android 13 and later) and registers this phone. */
export async function registerPush(uid: string | null): Promise<void> {
  signedInAs = uid;
  const push = nativePush();
  if (!push || !uid || !cloudEnabled) return;
  try {
    if (!listening) {
      await push.addListener("registration", (e) => {
        if (signedInAs && typeof e?.value === "string") saveToken(e.value).catch(() => {});
      });
      await push.addListener("registrationError", () => {});
      listening = true;
    }
    let permission = await push.checkPermissions();
    if (permission.receive === "prompt") permission = await push.requestPermissions();
    if (permission.receive === "granted") await push.register();
  } catch {
    // Push is optional. A failure here must never stop the app from working.
  }
}

/** Before a sign-out: this phone stops receiving updates for the account that is leaving. */
export async function forgetPushToken(): Promise<void> {
  signedInAs = null;
  const token = savedToken();
  if (!token) return;
  keepToken(null);
  await cloudRpc("release_push_token", { p_token: token }).catch(() => {});
}

onBeforeSignOut(forgetPushToken);
