"use client";

/**
 * Supabase connection (no extra packages: plain fetch calls).
 * Everything is OFF unless NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set
 * (see SUPABASE-SETUP.md). With no values the app keeps saving on the device only.
 *
 * Every shop record is one row in the `docs` table: { collection, id, uid, data }.
 * The row-level security rules in supabase/schema.sql decide who can read or change each row.
 * Live updates use a short poll (every 4 seconds) rather than a websocket.
 */
import { useEffect, useState } from "react";
import { pinFollow, pinLockedNow, subscribePin } from "./pin";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const cloudEnabled = !!(URL_ && KEY);
const SESSION_KEY = "aw-supa";
const POLL_MS = 4000;

export type Row = Record<string, any>;
export type Unsubscribe = () => void;
type Session = { access_token: string; refresh_token?: string; expires_at?: number; user?: { id: string; email?: string } };

/* ---------- session ---------- */
let session: Session | null = null;
let ready = false;
let isAdminNow = false;
let emailNow: string | undefined;
let uidNow = "";
let started = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(f => f());

const uidOf = (token: string): string => {
  try {
    const b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(b64)).sub || "";
  } catch { return ""; }
};
const toSession = (j: any): Session => ({
  access_token: j.access_token,
  refresh_token: j.refresh_token,
  expires_at: j.expires_at ?? Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
  user: j.user,
});
function saveSession(s: Session | null) {
  session = s;
  uidNow = s ? (s.user?.id || uidOf(s.access_token)) : "";
  emailNow = s?.user?.email;
  try { s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY); } catch {}
  pinFollow(s); // keep the token saved under the PIN current
}
const authPost = async (path: string, body: unknown) => {
  const r = await fetch(`${URL_}/auth/v1${path}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.error_description || j.error || `auth ${r.status}`);
  return j;
};

/** Refresh the sign-in token shortly before it expires. */
async function fresh() {
  if (pinLockedNow()) return; // locked: leave the saved token alone until the PIN is entered
  if (!session?.refresh_token || !session.expires_at || session.expires_at - 60 > Date.now() / 1000) return;
  try {
    const j = await fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: session.refresh_token }) }).then(r => r.json());
    if (j.access_token) saveSession(toSession(j));
  } catch {}
}

async function checkAdmin() {
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/is_admin`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${session?.access_token || KEY}`, "Content-Type": "application/json" }, body: "{}" });
    isAdminNow = r.ok && (await r.json()) === true;
  } catch { isAdminNow = false; }
}

/** Make sure there is a session: an anonymous visitor one if nobody has signed in. */
async function ensure() {
  if (!cloudEnabled) return;
  try { const s = localStorage.getItem(SESSION_KEY); if (s && !session) session = JSON.parse(s); } catch {}
  if (!session) {
    try { const j = await authPost("/signup", { data: {} }); if (j.access_token) saveSession(toSession(j)); }
    catch (e) { console.warn("anonymous sign-in failed (enable it in Supabase > Authentication > Sign In / Providers)", e); }
  }
  await fresh();
  await checkAdmin();
  ready = true;
  notify();
}
function start() {
  if (started || !cloudEnabled || typeof window === "undefined") return;
  started = true;
  try { const s = localStorage.getItem(SESSION_KEY); if (s) saveSession(JSON.parse(s)); } catch {}
  ensure();
}

export function useAuth() {
  const [, tick] = useState(0);
  useEffect(() => {
    start();
    const f = () => tick(n => n + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  return { ready, uid: uidNow, isAdmin: isAdminNow, email: emailNow };
}
export const myUid = () => uidNow;
export const cloudIsAdmin = () => isAdminNow;

/* ---------- accounts (Supabase sign-in) ---------- */
/** Create a sign-in. Returns the new user id. Fails if email confirmation is still on in Supabase. */
export async function cloudSignUp(email: string, password: string, username: string): Promise<string> {
  const j = await authPost("/signup", { email: email.trim(), password, data: { username } });
  if (!j.access_token) throw new Error("confirm-email");
  saveSession(toSession(j));
  await checkAdmin();
  notify();
  return uidNow;
}
/** Sign in as a customer, tailor or seller. */
export async function cloudSignIn(email: string, password: string): Promise<string> {
  const j = await authPost("/token?grant_type=password", { email: email.trim(), password });
  saveSession(toSession(j));
  await checkAdmin();
  notify();
  return uidNow;
}
const beforeSignOut: (() => Promise<void>)[] = [];
/** Runs before each sign-out, while the sign-in still works. Used to stop push notifications on this phone. */
export function onBeforeSignOut(fn: () => Promise<void>) { beforeSignOut.push(fn); }
/** Back to an anonymous visitor. */
export async function cloudSignOut() {
  if (!cloudEnabled) return;
  for (const fn of beforeSignOut) { try { await fn(); } catch {} }
  saveSession(null);
  await ensure();
}
/** Call a database function (see supabase/schema.sql). */
export async function cloudRpc<T = unknown>(name: string, args: Record<string, unknown>): Promise<T> {
  return (await rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) })) as T;
}
/** Read one record once. */
export async function cloudFetchDoc(name: string, id: string): Promise<Row | null> {
  const rows = ((await rest(`docs?select=data&collection=eq.${q(name)}&id=eq.${q(id)}`)) as { data: Row }[]) || [];
  return rows[0]?.data ?? null;
}

/** Admin signs in with the email and password of a Supabase user who is listed in the admins table. */
export async function adminLogin(email: string, password: string) {
  if (!cloudEnabled) throw new Error("Cloud is not set up");
  const j = await authPost("/token?grant_type=password", { email: email.trim(), password });
  saveSession(toSession(j));
  await checkAdmin();
  if (!isAdminNow) { saveSession(null); await ensure(); throw new Error("Not an admin account"); }
  notify();
}
export async function adminLogout() {
  if (!cloudEnabled) return;
  saveSession(null);
  await ensure(); // back to an anonymous visitor
}

/* ---------- sign-in kept on this phone (PIN) and the SMS check ---------- */
/** The signed-in person's refresh token and email, to keep the sign-in on this phone. Null when nobody has signed in. */
export function cloudSnapshot(): { refresh_token: string; email: string } | null {
  if (!session?.refresh_token || !uidNow || !emailNow) return null;
  return { refresh_token: session.refresh_token, email: emailNow };
}
/** Sign back in with a saved refresh token: "ok", "expired" (the server refused that token) or "offline" (no answer). */
export async function cloudRestore(refreshToken: string): Promise<"ok" | "expired" | "offline"> {
  if (!cloudEnabled) return "offline";
  let r: Response;
  try {
    r = await fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: refreshToken }) });
  } catch { return "offline"; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return r.status === 400 || r.status === 401 || r.status === 403 ? "expired" : "offline";
  if (!j.access_token) return "expired";
  saveSession(toSession(j));
  await checkAdmin();
  notify();
  return "ok";
}
const authHeaders = () => ({ apikey: KEY, Authorization: `Bearer ${session?.access_token || KEY}`, "Content-Type": "application/json" });
async function authFail(r: Response) {
  const j = await r.json().catch(() => ({}));
  return new Error(j.msg || j.error_description || j.error || `auth ${r.status}`);
}
/** The signed-in person's sign-in record: when the email and the phone were confirmed. */
export async function cloudAuthUser(): Promise<Row | null> {
  if (!cloudEnabled || !session) return null;
  await fresh();
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: authHeaders() });
  return r.ok ? r.json() : null;
}
/** Send a 6-digit code by SMS to a phone number in international form (+234…). Needs Phone sign-in turned on in Supabase. */
export async function cloudPhoneStart(phone: string) {
  await fresh();
  const r = await fetch(`${URL_}/auth/v1/user`, { method: "PUT", headers: authHeaders(), body: JSON.stringify({ phone }) });
  if (!r.ok) throw await authFail(r);
}
/** Check the code from the SMS and confirm the phone number. */
export async function cloudPhoneVerify(phone: string, token: string) {
  const r = await fetch(`${URL_}/auth/v1/verify`, { method: "POST", headers: authHeaders(), body: JSON.stringify({ type: "phone_change", phone, token }) });
  if (!r.ok) throw await authFail(r);
}

/** Email a link to reset the password. The link opens redirectTo with the reset token in the address. */
export async function cloudRequestReset(email: string, redirectTo: string) {
  const r = await fetch(`${URL_}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim() }),
  });
  if (!r.ok) throw await authFail(r);
}
/** Set a new password, using the token from a reset link. */
export async function cloudSetPassword(token: string, password: string) {
  const r = await fetch(`${URL_}/auth/v1/user`, {
    method: "PUT", headers: { apikey: KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ password }),
  });
  if (!r.ok) throw await authFail(r);
}

/* ---------- data calls ---------- */
const headers = (extra: Record<string, string> = {}) => ({
  apikey: KEY, Authorization: `Bearer ${session?.access_token || KEY}`, "Content-Type": "application/json", ...extra,
});
async function rest(path: string, init: { method?: string; body?: string; prefer?: string } = {}) {
  await fresh();
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    method: init.method || "GET", body: init.body, headers: headers(init.prefer ? { Prefer: init.prefer } : {}),
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text().catch(() => "")}`);
  if (r.status === 204) return null;
  return r.json().catch(() => null);
}
const q = (v: string) => encodeURIComponent(v);
const clean = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const inList = (ids: string[]) => `in.(${ids.map(v => `"${v.replace(/"/g, '\\"')}"`).join(",")})`;

/**
 * Poll a query every few seconds. Calls cb at once and after every change. Nothing is read while the app is
 * locked, and the read runs at once when the app unlocks, instead of waiting for the next tick.
 */
function poll<T>(load: () => Promise<T>, cb: (v: T) => void, label: string): Unsubscribe {
  if (!cloudEnabled) return () => {};
  let alive = true;
  let last = "";
  let busyUntil = 0; // one read at a time, so slow answers do not pile up; a read that never answers is given up after 15 s
  const run = async () => {
    if (pinLockedNow() || Date.now() < busyUntil) return;
    busyUntil = Date.now() + 15_000;
    try {
      const v = await load();
      const s = JSON.stringify(v);
      if (alive && s !== last) { last = s; cb(v); }
    } catch (e) { console.warn("watch " + label, e); }
    finally { busyUntil = 0; }
  };
  let wasLocked = pinLockedNow();
  const onPin = () => {
    const now = pinLockedNow();
    if (wasLocked && !now) run();
    wasLocked = now;
  };
  const unsubPin = subscribePin(onPin);
  run();
  const t = setInterval(run, POLL_MS);
  return () => { alive = false; clearInterval(t); unsubPin(); };
}

/* ---------- reading ---------- */
export function watchCollection(name: string, cb: (rows: Row[]) => void, uidFilter?: string): Unsubscribe {
  const filter = `collection=eq.${q(name)}${uidFilter ? `&uid=eq.${q(uidFilter)}` : ""}`;
  return poll(
    async () => ((await rest(`docs?select=data&${filter}&limit=1000`)) as { data: Row }[] || []).map(r => r.data),
    cb, name,
  );
}
export function watchDoc(path: string, cb: (data: Row | null) => void): Unsubscribe {
  const [c, d] = path.split("/");
  return poll(
    async () => {
      const rows = (await rest(`docs?select=data&collection=eq.${q(c)}&id=eq.${q(d)}`)) as { data: Row }[] || [];
      return rows[0]?.data ?? null;
    },
    cb, path,
  );
}
/** Like watchCollection, but keeps each record's id (for lists keyed by account id). */
export function watchCollectionRows(name: string, cb: (rows: { id: string; data: Row }[]) => void): Unsubscribe {
  return poll(
    async () => ((await rest(`docs?select=id,data&collection=eq.${q(name)}&limit=1000`)) as { id: string; data: Row }[] || []),
    cb, name,
  );
}
/** Poll a database function that takes no arguments (see supabase/schema.sql). */
export function watchRpc<T>(name: string, cb: (v: T) => void): Unsubscribe {
  return poll(() => cloudRpc<T>(name, {}), cb, name);
}

/* ---------- writing ---------- */
async function upsert(rows: Row[]) {
  if (!rows.length) return;
  await rest("docs?on_conflict=collection,id", { method: "POST", body: JSON.stringify(rows), prefer: "resolution=merge-duplicates,return=minimal" });
}
export async function cloudSet(name: string, id: string, data: Row) {
  if (!cloudEnabled) return;
  try { await upsert([{ collection: name, id, uid: uidNow || null, data: clean(data) }]); } catch (e) { console.warn("save " + name, e); }
}
/** Save one record and throw if it is refused, for steps the person must know about. The owner defaults to the signed-in person. */
export async function cloudSave(name: string, id: string, data: Row, owner: string = uidNow) {
  if (!cloudEnabled) throw new Error("offline");
  await upsert([{ collection: name, id, uid: owner || null, data: clean(data) }]);
}
export async function cloudDelete(name: string, id: string) {
  if (!cloudEnabled) return;
  try { await rest(`docs?collection=eq.${q(name)}&id=eq.${q(id)}`, { method: "DELETE", prefer: "return=minimal" }); } catch (e) { console.warn("delete " + name, e); }
}

/** Make the collection match `next`, writing only what changed. Admin only. */
export async function cloudSync<T extends Row>(name: string, prev: T[], next: T[], keyOf: (x: T) => string, mirror?: { name: string; pick: (x: T) => Row }) {
  if (!cloudEnabled) return;
  const before = new Map(prev.map(x => [keyOf(x), JSON.stringify(clean(x))]));
  const after = new Set(next.map(keyOf));
  const upserts: Row[] = [];
  const gone: string[] = [];
  for (const x of next) {
    const k = keyOf(x);
    if (before.get(k) !== JSON.stringify(clean(x))) {
      upserts.push({ collection: name, id: k, data: clean(x) });
      if (mirror) upserts.push({ collection: mirror.name, id: k, data: clean(mirror.pick(x)) });
    }
  }
  for (const x of prev) { const k = keyOf(x); if (!after.has(k)) gone.push(k); }
  try {
    await upsert(upserts);
    if (gone.length) {
      await rest(`docs?collection=eq.${q(name)}&id=${q(inList(gone))}`, { method: "DELETE", prefer: "return=minimal" });
      if (mirror) await rest(`docs?collection=eq.${q(mirror.name)}&id=${q(inList(gone))}`, { method: "DELETE", prefer: "return=minimal" });
    }
  } catch (e) { console.warn("sync " + name, e); }
}
