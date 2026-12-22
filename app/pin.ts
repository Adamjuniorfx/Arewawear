"use client";

/**
 * A 4-digit PIN for the signed-in person on the Android app.
 *
 * After the first email and password sign-in, the app offers to set a PIN (see PinSetup). The
 * sign-in (a refresh token) is then kept on this phone, encrypted with AES-GCM. The key comes from
 * the PIN through PBKDF2. The PIN and the token never leave the phone. Only the Android app uses this.
 *
 * The app locks when it opens, and when it comes back after LOCK_AFTER_MS in the background, until
 * the PIN is entered. While locked, the sign-in is not refreshed, so the saved token still matches.
 * Moving between pages inside an open app does not lock again: the open state and the key are kept
 * in the app's session storage, and both are dropped when the app locks or is closed.
 *
 * Honest limit: 4 digits is a convenience lock, not a strong password. Anyone who can copy this
 * phone's app storage can try every PIN offline. Five wrong tries remove the saved sign-in, and the
 * email and password are needed again.
 */

const KEY = "aw-pin";
const SESSION_KEY = "aw-supa";
const OPEN_KEY = "aw-pin-open";
const HELD_KEY = "aw-pin-key";
const MAX_TRIES = 5;
const ITERATIONS = 310000; // OWASP's recommended count for PBKDF2-SHA256
/** The app locks again when it comes back after this long in the background. */
export const LOCK_AFTER_MS = 60_000;
export const SIGNOUT_EVT = "aw-signout";

export type PinPayload = { rt: string; email: string; label: string };
export type PinResult =
  | { status: "ok"; payload: PinPayload }
  | { status: "wrong"; left: number }
  | { status: "locked" }
  | { status: "none" };
type Vault = { v: 1; label: string; email: string; salt: string; iv: string; ct: string; fails: number };

// The derived key, as base64 of its 32 bytes. Held for this app run, and in session storage while the app is open.
let heldRaw: string | null = null;
// null until the first check in this app run; then whether the app is locked.
let locked: boolean | null = null;
// Offer a PIN after an email sign-in, until one is created or skipped.
let setupDue = false;
let setupName = "";
let version = 0;
const listeners = new Set<() => void>();
const changed = () => { version++; listeners.forEach(f => f()); };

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
/** The PIN's key as 32 raw bytes (base64). Same key material as before, so a PIN saved earlier still opens. */
async function derive(pin: string, saltB64: string): Promise<string> {
  const base = await crypto.subtle.importKey("raw", enc(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: unb64(saltB64), iterations: ITERATIONS, hash: "SHA-256" }, base, 256,
  );
  return b64(bits);
}
function aesOf(raw: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", unb64(raw), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
async function seal(raw: string, payload: PinPayload) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesOf(raw), enc(JSON.stringify(payload)));
  return { iv: b64(iv), ct: b64(ct) };
}
function readVault(): Vault | null {
  if (typeof window === "undefined") return null;
  try { const v = localStorage.getItem(KEY); return v ? (JSON.parse(v) as Vault) : null; } catch { return null; }
}
function writeVault(v: Vault) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {}
}
/** The stored sign-in of a person (not an anonymous visitor), or null. */
function storedSignIn(): { rt: string; email: string } | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (s?.refresh_token && s.user?.email) return { rt: s.refresh_token, email: s.user.email };
  } catch {}
  return null;
}

/** Keep the key for this app run, and for this app session so a page move does not ask for the PIN again. */
function holdKey(raw: string, salt: string) {
  heldRaw = raw;
  try { sessionStorage.setItem(HELD_KEY, JSON.stringify({ salt, raw })); } catch {}
}
function dropKey() {
  heldRaw = null;
  try { sessionStorage.removeItem(HELD_KEY); } catch {}
}
/** Restore the key kept for this app session, but only for the PIN that is saved now. */
function restoreKey() {
  try {
    const s = JSON.parse(sessionStorage.getItem(HELD_KEY) || "null");
    const v = readVault();
    if (s?.raw && v && s.salt === v.salt) heldRaw = s.raw;
  } catch {}
}
/** The key for the saved PIN, if this run holds it. */
function keyNow(): string | null {
  if (locked === null) pinLockedNow();
  return heldRaw;
}
/** Has this app session been unlocked (by the PIN or an email sign-in) and not locked since? */
function openNow(): boolean {
  try { return sessionStorage.getItem(OPEN_KEY) === "1"; } catch { return false; }
}

/** True only in the Android app (the native shell). */
export function pinAvailable(): boolean {
  if (typeof window === "undefined" || !globalThis.crypto?.subtle) return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return cap?.isNativePlatform?.() === true;
}
/** Whose PIN this is (shown on the PIN pad), or null. */
export function pinName(): string | null {
  return pinAvailable() ? readVault()?.label || null : null;
}
/** Is a PIN set on this phone? */
export function pinSaved(): boolean {
  return pinAvailable() && readVault() !== null;
}
/** Is the PIN saved on this phone the one for this email? */
export function pinBelongsTo(email: string): boolean {
  const v = readVault();
  return !!v && !!email && v.email.toLowerCase() === email.trim().toLowerCase();
}
/** Remove the PIN from this phone. */
export function pinForget() {
  dropKey();
  try { localStorage.removeItem(KEY); } catch {}
  changed();
}
/** Set (or replace) the PIN for the signed-in person. The app stays open after this: the PIN is not asked again until the app locks. */
export async function pinCreate(pin: string, payload: PinPayload) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const raw = await derive(pin, salt);
  const s = await seal(raw, payload);
  writeVault({ v: 1, label: payload.label, email: payload.email, salt, iv: s.iv, ct: s.ct, fails: 0 });
  holdKey(raw, salt);
  setupDue = false;
  pinSetLocked(false);
  changed();
}
/** Store the current sign-in again, using the key held in this run. False when no key is held. */
export async function pinResave(payload: PinPayload): Promise<boolean> {
  const v = readVault();
  const raw = keyNow();
  if (!raw || !v) return false;
  const s = await seal(raw, payload);
  writeVault({ ...v, label: payload.label, email: payload.email, iv: s.iv, ct: s.ct, fails: 0 });
  return true;
}
/** Keep the saved refresh token current while the app is unlocked. Called whenever the sign-in changes. */
export function pinFollow(s: { refresh_token?: string; user?: { email?: string } } | null) {
  if (!keyNow() || !s?.refresh_token || !s.user?.email) return;
  const v = readVault();
  if (!v || v.email !== s.user.email) return;
  pinResave({ rt: s.refresh_token, email: s.user.email, label: v.label }).catch(() => {});
}
/** Check a PIN and return the saved sign-in. The fifth wrong try removes it. */
export async function pinUnlock(pin: string): Promise<PinResult> {
  const v = readVault();
  if (!v) return { status: "none" };
  let raw: string;
  try { raw = await derive(pin, v.salt); } catch { pinForget(); return { status: "none" }; }
  let payload: PinPayload;
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(v.iv) }, await aesOf(raw), unb64(v.ct));
    payload = JSON.parse(new TextDecoder().decode(plain));
  } catch {
    const fails = (v.fails || 0) + 1;
    if (fails >= MAX_TRIES) { pinForget(); return { status: "locked" }; }
    writeVault({ ...v, fails });
    return { status: "wrong", left: MAX_TRIES - fails };
  }
  holdKey(raw, v.salt);
  writeVault({ ...v, fails: 0 });
  return { status: "ok", payload };
}

/** Is the app locked for its PIN right now? Decided once per app run, from the saved sign-in and PIN. */
export function pinLockedNow(): boolean {
  if (locked === null) {
    // A page move inside an open app keeps it open, and keeps its key.
    const open = openNow();
    if (open) restoreKey();
    locked = pinSaved() && storedSignIn() !== null && !open;
  }
  return locked;
}
/** Lock or unlock the app. Locking drops the key, so the PIN is needed again. */
export function pinSetLocked(on: boolean) {
  if (on) {
    dropKey();
    try { sessionStorage.removeItem(OPEN_KEY); } catch {}
  } else {
    try { sessionStorage.setItem(OPEN_KEY, "1"); } catch {}
  }
  if (locked !== on) { locked = on; changed(); }
}
/** Lock the app when it comes back from the background, if a PIN is set for a signed-in person. */
export function pinLockApp() {
  if (pinSaved() && storedSignIn() !== null) pinSetLocked(true);
}

/** Offer (true) or drop (false) the PIN setup. The label is the name the PIN pad greets, e.g. the username. */
export function pinSetupRequest(on: boolean, label = "") {
  setupDue = on;
  if (label) setupName = label;
  changed();
}
export function pinSetupDueNow() { return setupDue; }
export function pinSetupLabel() { return setupName; }

/** Components re-render when the PIN, the lock or the setup prompt changes. */
export function subscribePin(f: () => void) {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
export function pinVersionNow() { return version; }

/** Ask the app to run its sign-out steps (keep or remove the PIN, then sign out). */
export function requestPinSignOut() {
  try { window.dispatchEvent(new Event(SIGNOUT_EVT)); } catch {}
}
