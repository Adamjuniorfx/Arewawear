"use client";

/**
 * Customer accounts (buyer / seller / tailor).
 * Saved in this browser/phone for now (same idea as store.ts). When you add a real backend,
 * replace readAccounts/writeAccounts and the hashing with calls to your server, and keep the
 * rest of the app the same. Passwords are never stored as plain text.
 */
import { useCallback, useEffect, useState } from "react";
import { cloudEnabled, useAuth as useCloudAuth, cloudSignUp, cloudSignIn, cloudSignOut, cloudRpc, cloudSet, cloudSave, cloudDelete, cloudFetchDoc, cloudSnapshot, cloudRestore, cloudRequestReset, cloudIsAdmin, myUid, watchCollection, watchDoc, type Row } from "./cloud";
import { pinAvailable, pinBelongsTo, pinName, pinSaved, pinUnlock, pinResave, pinForget, pinSetLocked, pinSetupRequest, requestPinSignOut } from "./pin";

export type Role = "buyer" | "seller" | "tailor";
/** A payment account: the bank, the name on the account, and the account number. */
export type PayDetails = { bankName: string; accountName: string; accountNumber: string };
export type Account = {
  id: string; role: Role; email: string; phone: string; username: string;
  dob: string; address: string; country: string; state?: string; city?: string; passHash: string; date: string;
  pay?: PayDetails; // buyers keep theirs here; sellers and tailors keep theirs on their shop record
};
export type SignUp = Omit<Account, "id" | "passHash" | "date"> & { password: string };
/** The details a person gives at sign-up and can change later from their profile. */
export type Details = Pick<Account, "phone" | "dob" | "address" | "country" | "state" | "city">;
export type AuthErr = "role" | "email" | "phone" | "user" | "dob" | "addr" | "country" | "state" | "city" | "pass" | "taken" | "login" | "confirm";
/** Errors from signing back in with the PIN saved on this phone. */
export type PinErr = "pinwrong" | "pinlocked" | "pinexpired" | "pinnone" | "pinoffline";
export type PinLogin = { ok: true; account: Account } | { ok: false; err: PinErr; left?: number };
export const ROLES: Role[] = ["buyer", "seller", "tailor"];
export const NG_STATES = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT Abuja", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];
/** "12 Zaria Road, Sabon Gari, Kano" from an account (older accounts may not have city/state) */
export const fullAddress = (a: { address: string; city?: string; state?: string }) => [a.address, a.city, a.state].filter(Boolean).join(", ");
export const COUNTRIES = ["Nigeria", "Niger", "Ghana", "Cameroon", "Chad", "Benin", "Togo", "Sudan", "Senegal", "Mali", "Burkina Faso", "United Kingdom", "United States", "Canada", "Saudi Arabia", "United Arab Emirates", "Other"];

const AK = "aw-accounts";
const SK = "aw-session";
const EVT = "aw-auth";

function readJSON<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } }
function writeJSON(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
const ping = () => { try { window.dispatchEvent(new Event(EVT)); } catch {} };

export const normPhone = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.startsWith("0") && d.length === 11 ? "234" + d.slice(1) : d;
};
const uid = () => "U-" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 46656).toString(36).toUpperCase();

async function hashPass(pw: string, salt: string): Promise<string> {
  const text = "arewawear:" + salt + ":" + pw;
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {}
  let h = 5381; for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0; // fallback for very old webviews
  return "x" + (h >>> 0).toString(16);
}

/** Trim the details and keep the phone number in one form (234…), ready to check and save. */
export const tidyDetails = (d: Details): Details => ({
  phone: normPhone(d.phone), dob: d.dob, address: d.address.trim(), country: d.country.trim(), state: (d.state ?? "").trim(), city: (d.city ?? "").trim(),
});

/** Checks the details given at sign-up or later on the profile. Returns the first problem, or null. */
export function validateDetails(d: Details): AuthErr | null {
  const ph = normPhone(d.phone); if (ph.length < 8 || ph.length > 15) return "phone";
  const t = Date.parse(d.dob);
  if (!d.dob || Number.isNaN(t) || t > Date.now() || new Date(t).getFullYear() < 1900) return "dob";
  if (d.address.trim().length < 5) return "addr";
  if (d.country.trim().length < 2) return "country";
  if ((d.state ?? "").trim().length < 2) return "state";
  if ((d.city ?? "").trim().length < 2) return "city";
  return null;
}

export function validate(d: SignUp): AuthErr | null {
  if (!ROLES.includes(d.role)) return "role";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) return "email";
  const ph = normPhone(d.phone); if (ph.length < 8 || ph.length > 15) return "phone";
  if (!/^[a-z0-9_.]{3,20}$/.test(d.username.trim().toLowerCase())) return "user";
  const bad = validateDetails(d); if (bad) return bad;
  if (d.password.length < 6) return "pass";
  return null;
}

/** A sign-in that still has to be checked with the PIN saved on this phone (the first PIN created). */
let pinCheck: { account: Account } | null = null;

/**
 * Sign in with email or phone and password (cloud). On the Android app:
 * - a PIN saved on this phone for this person is asked for before the app opens, and kept;
 * - with `newPin` (after "Forgot PIN"), or when the saved PIN is someone else's, the old PIN is removed and a new one is offered.
 */
export async function signInWithEmail(ident: string, password: string, opts: { newPin?: boolean } = {}): Promise<{ ok: true; account: Account } | { ok: false; err: AuthErr }> {
  const q = ident.trim().toLowerCase(); const qp = normPhone(ident);
  let email: string | null = null;
  try { email = await cloudRpc<string | null>("login_email", { p_ident: q, p_phone: qp.length >= 8 ? qp : "" }); } catch {}
  if (!email) return { ok: false, err: "login" };
  let uid = "";
  try { uid = await cloudSignIn(email, password); } catch { return { ok: false, err: "login" }; }
  const mine = await cloudFetchDoc("accounts", uid);
  if (!mine) { await cloudSignOut(); return { ok: false, err: "login" }; }
  const account: Account = { ...(mine as Account), id: uid };
  pinCheck = null;
  if (opts.newPin || !pinBelongsTo(email)) {
    pinForget();
    if (pinAvailable() && !cloudIsAdmin()) pinSetupRequest(true, account.username);
    pinSetLocked(false);
  } else if (pinAvailable() && !cloudIsAdmin()) {
    // Signed in again on this phone: the PIN saved here is asked for before the app opens.
    pinCheck = { account };
    pinSetLocked(true);
  } else {
    pinSetLocked(false);
  }
  return { ok: true, account };
}

/**
 * Email a password-reset link to the account that matches an email, phone number or username.
 * The answer is the same whether or not an account matches, so nobody can test which emails have accounts.
 */
export async function requestPasswordReset(ident: string): Promise<"sent" | "fail"> {
  const q = ident.trim().toLowerCase(); const qp = normPhone(ident);
  try {
    const email = await cloudRpc<string | null>("login_email", { p_ident: q, p_phone: qp.length >= 8 ? qp : "" });
    if (email) await cloudRequestReset(email, `${window.location.origin}/`);
    return "sent";
  } catch { return "fail"; }
}

/**
 * A password-reset link opens this site with the reset token in the address.
 * Reads the token once and clears it from the address bar. Null when the address has no reset details.
 */
export function takeRecoveryToken(): { token: string } | { expired: true } | null {
  if (typeof window === "undefined" || !window.location.hash) return null;
  const p = new URLSearchParams(window.location.hash.slice(1));
  const at = p.get("access_token");
  let out: { token: string } | { expired: true } | null = null;
  if (p.get("type") === "recovery" && at) out = { token: at };
  else if (p.get("error_code") === "otp_expired") out = { expired: true };
  if (out) { try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch {} }
  return out;
}

/** Unlock the app with the PIN saved on this phone (Android app only). The app stays locked until this works. */
export async function cloudUnlockPin(pin: string): Promise<PinLogin> {
  const r = await pinUnlock(pin);
  if (r.status === "wrong") return { ok: false, err: "pinwrong", left: r.left };
  if (r.status !== "ok") { pinCheck = null; await cloudSignOut(); return { ok: false, err: r.status === "locked" ? "pinlocked" : "pinnone" }; }
  if (pinCheck) {
    // Signed in again with email and password just now: that sign-in is the live one. Keep it, saved under this same PIN.
    const { account } = pinCheck; pinCheck = null;
    const snap = cloudSnapshot();
    if (!snap) return { ok: false, err: "pinexpired" };
    await pinResave({ rt: snap.refresh_token, email: snap.email, label: r.payload.label });
    pinSetLocked(false);
    return { ok: true, account };
  }
  // Revisit (app reopened, or back from the background): the saved sign-in is restored with the PIN.
  // A network failure keeps the saved PIN; only a refused token removes it.
  const back = await cloudRestore(r.payload.rt);
  if (back === "offline") return { ok: false, err: "pinoffline" };
  if (back === "expired") { pinForget(); await cloudSignOut(); return { ok: false, err: "pinexpired" }; }
  // The server issued a new refresh token and the old one is used up, so save the new one under the same PIN.
  const snap = cloudSnapshot();
  if (snap) await pinResave({ rt: snap.refresh_token, email: snap.email, label: r.payload.label });
  const me = myUid();
  let mine: Row | null = null;
  try { mine = await cloudFetchDoc("accounts", me); }
  catch { return { ok: false, err: "pinoffline" }; }
  if (!mine) { pinForget(); await cloudSignOut(); return { ok: false, err: "pinexpired" }; }
  pinSetLocked(false);
  return { ok: true, account: { ...(mine as Account), id: me } };
}

/** Accounts on Supabase (when the backend is connected). The account id is the Supabase user id. */
function useCloudAccounts() {
  const c = useCloudAuth();
  const [profile, setProfile] = useState<Account | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  useEffect(() => {
    if (!c.ready || !c.uid || c.isAdmin) { setProfile(null); return; }
    return watchDoc(`accounts/${c.uid}`, d => setProfile(d ? ({ ...(d as Account), id: c.uid }) : null));
  }, [c.ready, c.uid, c.isAdmin]);
  useEffect(() => {
    if (!c.isAdmin) { setAccounts([]); return; }
    return watchCollection("accounts", rows => setAccounts((rows as Account[]).map(r => ({ ...r, id: String(r.id ?? "") }))));
  }, [c.isAdmin]);

  async function register(d: SignUp): Promise<{ ok: true; account: Account } | { ok: false; err: AuthErr }> {
    const bad = validate(d); if (bad) return { ok: false, err: bad };
    const email = d.email.trim().toLowerCase(), username = d.username.trim().toLowerCase(), phone = normPhone(d.phone);
    try {
      const taken = await cloudRpc<string | null>("account_conflict", { p_username: username, p_email: email, p_phone: phone });
      if (taken) return { ok: false, err: "taken" };
    } catch {}
    let id: string;
    try { id = await cloudSignUp(email, d.password, username); }
    catch (e) {
      const m = e instanceof Error ? e.message : "";
      if (/confirm/i.test(m)) return { ok: false, err: "confirm" };
      return { ok: false, err: /already|registered|exists/i.test(m) ? "taken" : "email" };
    }
    const acc: Account = {
      id, role: d.role, email, phone, username, dob: d.dob, address: d.address.trim(), country: d.country.trim(), state: (d.state ?? "").trim(), city: (d.city ?? "").trim(),
      passHash: "", date: new Date().toISOString(),
    };
    pinForget(); // a new account replaces the PIN saved on this phone
    await cloudSet("accounts", id, { ...acc, id });
    if (pinAvailable() && !cloudIsAdmin()) pinSetupRequest(true, username); // offer a PIN for this phone
    return { ok: true, account: acc };
  }
  /** Sign out. On the Android app, if a PIN is set, first ask whether to keep it on the phone. */
  const logout = () => {
    if (!c.isAdmin && pinSaved() && cloudSnapshot()) requestPinSignOut();
    else cloudSignOut();
  };
  const remove = (id: string) => { cloudDelete("accounts", id); };
  /** Save a buyer's own payment account (an admin saves anyone's). Returns null when saved, or "fail". */
  async function savePay(acc: Account, pay: PayDetails): Promise<string | null> {
    if (!acc.id) return "fail";
    try { await cloudSave("accounts", acc.id, { ...acc, pay }, acc.id); return null; }
    catch (e) { console.warn("payment account", e); return "fail"; }
  }

  /** Save the person's own details: phone, date of birth, country, state, city and address. Email, username and payment are not changed here. */
  async function saveDetails(acc: Account, d: Details): Promise<AuthErr | "fail" | null> {
    const next = tidyDetails(d);
    const bad = validateDetails(next); if (bad) return bad;
    if (!acc.id) return "fail";
    if (next.phone !== normPhone(acc.phone)) {
      // a new phone number must not belong to another account, because the phone number is also a way to sign in
      try { if (await cloudRpc<string | null>("account_conflict", { p_username: "", p_email: "", p_phone: next.phone })) return "taken"; }
      catch { return "fail"; }
    }
    try { await cloudSave("accounts", acc.id, { ...acc, ...next }, acc.id); return null; }
    catch (e) { console.warn("account details", e); return "fail"; }
  }

  return { ready: c.ready, account: profile, accounts, register, login: signInWithEmail, logout, remove, savePay, saveDetails, pinName: pinName(), unlockPin: cloudUnlockPin };
}

/** Deletes the signed-in account and its personal data on the server, then signs this phone out. */
export async function deleteOwnAccount(): Promise<"done" | "open" | "fail"> {
  try { await cloudRpc("delete_my_account", {}); }
  catch (e) { return String((e as Error)?.message ?? e).includes("open_work") ? "open" : "fail"; }
  pinForget();
  await cloudSignOut();
  return "done";
}

export function useAuthUser() {
  if (cloudEnabled) return useCloudAccounts();
  return useLocalAccounts();
}

function useLocalAccounts() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [sid, setSid] = useState("");
  const [ready, setReady] = useState(false);
  const load = useCallback(() => {
    setAccounts(readJSON<Account[]>(AK, []));
    try { setSid(sessionStorage.getItem(SK) || localStorage.getItem(SK) || ""); } catch { setSid(""); }
    setReady(true);
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("storage", load); window.addEventListener(EVT, load);
    return () => { window.removeEventListener("storage", load); window.removeEventListener(EVT, load); };
  }, [load]);

  const account = accounts.find(a => a.id === sid) ?? null;
  const setSession = (id: string) => { try { id ? localStorage.setItem(SK, id) : localStorage.removeItem(SK); } catch {} ping(); };

  async function register(d: SignUp): Promise<{ ok: true; account: Account } | { ok: false; err: AuthErr }> {
    const bad = validate(d); if (bad) return { ok: false, err: bad };
    const all = readJSON<Account[]>(AK, []);
    const email = d.email.trim().toLowerCase(), username = d.username.trim().toLowerCase(), phone = normPhone(d.phone);
    if (all.some(a => a.email === email || a.username === username || normPhone(a.phone) === phone)) return { ok: false, err: "taken" };
    const acc: Account = {
      id: uid(), role: d.role, email, phone, username, dob: d.dob, address: d.address.trim(), country: d.country.trim(), state: (d.state ?? "").trim(), city: (d.city ?? "").trim(),
      passHash: await hashPass(d.password, username), date: new Date().toISOString(),
    };
    writeJSON(AK, [acc, ...all]); setSession(acc.id);
    return { ok: true, account: acc };
  }
  async function login(ident: string, password: string): Promise<{ ok: true; account: Account } | { ok: false; err: AuthErr }> {
    const q = ident.trim().toLowerCase(); const qp = normPhone(ident);
    const acc = readJSON<Account[]>(AK, []).find(a => a.email === q || a.username === q || (qp.length >= 8 && normPhone(a.phone) === qp));
    if (!acc || acc.passHash !== (await hashPass(password, acc.username))) return { ok: false, err: "login" };
    setSession(acc.id);
    return { ok: true, account: acc };
  }
  const logout = () => setSession("");
  const remove = (id: string) => { writeJSON(AK, readJSON<Account[]>(AK, []).filter(a => a.id !== id)); if (id === sid) setSession(""); else ping(); };

  /** Save a buyer's own payment account (an admin saves anyone's). Returns null when saved, or "fail". */
  async function savePay(acc: Account, pay: PayDetails): Promise<string | null> {
    const all = readJSON<Account[]>(AK, []);
    if (!acc.id || !all.some(a => a.id === acc.id)) return "fail";
    writeJSON(AK, all.map(a => (a.id === acc.id ? { ...a, pay } : a)));
    ping();
    return null;
  }

  /** Save the person's own details (see the cloud version). */
  async function saveDetails(acc: Account, d: Details): Promise<AuthErr | "fail" | null> {
    const next = tidyDetails(d);
    const bad = validateDetails(next); if (bad) return bad;
    const all = readJSON<Account[]>(AK, []);
    if (!acc.id || !all.some(a => a.id === acc.id)) return "fail";
    if (all.some(a => a.id !== acc.id && normPhone(a.phone) === next.phone)) return "taken";
    writeJSON(AK, all.map(a => (a.id === acc.id ? { ...a, ...next } : a)));
    ping();
    return null;
  }

  // No PIN on a device-only account list.
  return { ready, account, accounts, register, login, logout, remove, savePay, saveDetails, pinName: null as string | null, unlockPin: async (): Promise<PinLogin> => ({ ok: false, err: "pinnone" }) };
}
