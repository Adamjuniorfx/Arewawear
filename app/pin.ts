"use client";

/**
 * Sign back in with a 4-digit PIN on the Android app.
 *
 * When someone signs out on the phone, their sign-in (a refresh token) is kept in this phone's
 * storage, encrypted with AES-GCM. The key comes from the PIN through PBKDF2. The PIN and the
 * token never leave the phone. Only the Android app uses this (see pinAvailable).
 *
 * Honest limit: 4 digits is a convenience lock, not a strong password. Anyone who can copy this
 * phone's app storage can try every PIN offline. In the app, 5 wrong tries (or "forgot PIN")
 * remove the saved sign-in, and the email and password are needed again.
 */

const KEY = "aw-pin";
const MAX_TRIES = 5;
const ITERATIONS = 310000; // OWASP's recommended count for PBKDF2-SHA256
export const SIGNOUT_EVT = "aw-signout";

export type PinPayload = { rt: string; email: string; label: string };
export type PinResult =
  | { status: "ok"; payload: PinPayload }
  | { status: "wrong"; left: number }
  | { status: "locked" }
  | { status: "none" };
type Vault = { v: 1; label: string; salt: string; iv: string; ct: string; fails: number };

// The derived key stays in memory for this app run only, so signing out right after a PIN
// sign-in does not ask for the PIN again.
let held: CryptoKey | null = null;

const enc = (s: string) => new TextEncoder().encode(s);

function b64(bytes: ArrayBuffer | Uint8Array): string {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
}
function unb64(s: string) {
  const bin = atob(s);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
async function derive(pin: string, saltB64: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: unb64(saltB64), iterations: ITERATIONS, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}
async function seal(key: CryptoKey, payload: PinPayload) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc(JSON.stringify(payload)));
  return { iv: b64(iv), ct: b64(ct) };
}
function readVault(): Vault | null {
  if (typeof window === "undefined") return null;
  try { const v = localStorage.getItem(KEY); return v ? (JSON.parse(v) as Vault) : null; } catch { return null; }
}
function writeVault(v: Vault) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {}
}

/** True only in the Android app (the native shell). */
export function pinAvailable(): boolean {
  if (typeof window === "undefined" || !globalThis.crypto?.subtle) return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return cap?.isNativePlatform?.() === true;
}
/** Whose sign-in is saved on this phone (shown on the PIN pad), or null. */
export function pinName(): string | null {
  return pinAvailable() ? readVault()?.label || null : null;
}
/** Is a sign-in saved on this phone? */
export function pinSaved(): boolean {
  return pinAvailable() && readVault() !== null;
}
/** Is the key for the saved sign-in still held in this app run (so no PIN is needed to re-save it)? */
export function pinHeld(): boolean {
  return held !== null;
}
/** Remove the saved sign-in from this phone. */
export function pinForget() {
  held = null;
  try { localStorage.removeItem(KEY); } catch {}
}
/** Save the signed-in person's sign-in under a new PIN. */
export async function pinCreate(pin: string, payload: PinPayload) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const key = await derive(pin, salt);
  const s = await seal(key, payload);
  writeVault({ v: 1, label: payload.label, salt, iv: s.iv, ct: s.ct, fails: 0 });
  held = key;
}
/** Store the current sign-in again, using the key held in this run. False when no key is held. */
export async function pinResave(payload: PinPayload): Promise<boolean> {
  const v = readVault();
  if (!held || !v) return false;
  const s = await seal(held, payload);
  writeVault({ ...v, label: payload.label, iv: s.iv, ct: s.ct, fails: 0 });
  return true;
}
/** Check a PIN and return the saved sign-in. The fifth wrong try removes it. */
export async function pinUnlock(pin: string): Promise<PinResult> {
  const v = readVault();
  if (!v) return { status: "none" };
  let key: CryptoKey;
  try { key = await derive(pin, v.salt); } catch { pinForget(); return { status: "none" }; }
  let payload: PinPayload;
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(v.iv) }, key, unb64(v.ct));
    payload = JSON.parse(new TextDecoder().decode(plain));
  } catch {
    const fails = (v.fails || 0) + 1;
    if (fails >= MAX_TRIES) { pinForget(); return { status: "locked" }; }
    writeVault({ ...v, fails });
    return { status: "wrong", left: MAX_TRIES - fails };
  }
  held = key;
  writeVault({ ...v, fails: 0 });
  return { status: "ok", payload };
}
/** Ask the app to run its sign-out steps (keep or create the PIN, then sign out). */
export function requestPinSignOut(label: string) {
  try { window.dispatchEvent(new CustomEvent<string>(SIGNOUT_EVT, { detail: label })); } catch {}
}
