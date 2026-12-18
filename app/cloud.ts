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
}
const authPost = async (path: string, body: unknown) => {
  const r = await fetch(`${URL_}/auth/v1${path}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.error_description || j.error || `auth ${r.status}`);
  return j;
};

/** Refresh the sign-in token shortly before it expires. */
async function fresh() {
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
/** Back to an anonymous visitor. */
export async function cloudSignOut() {
  if (!cloudEnabled) return;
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

/** Poll a query every few seconds. Calls cb at once and after every change. */
function poll<T>(load: () => Promise<T>, cb: (v: T) => void, label: string): Unsubscribe {
  if (!cloudEnabled) return () => {};
  let alive = true;
  let last = "";
  const run = async () => {
    try {
      const v = await load();
      const s = JSON.stringify(v);
      if (alive && s !== last) { last = s; cb(v); }
    } catch (e) { console.warn("watch " + label, e); }
  };
  run();
  const t = setInterval(run, POLL_MS);
  return () => { alive = false; clearInterval(t); };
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

/* ---------- writing ---------- */
async function upsert(rows: Row[]) {
  if (!rows.length) return;
  await rest("docs?on_conflict=collection,id", { method: "POST", body: JSON.stringify(rows), prefer: "resolution=merge-duplicates,return=minimal" });
}
export async function cloudSet(name: string, id: string, data: Row) {
  if (!cloudEnabled) return;
  try { await upsert([{ collection: name, id, uid: uidNow || null, data: clean(data) }]); } catch (e) { console.warn("save " + name, e); }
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
