"use client";

import { adminLogin, adminLogout, cloudDelete, cloudFetchDoc, cloudSave, watchCollectionRows, watchRpc } from "../cloud";
import { useAuthUser } from "../auth";
import { PayAccountCard, type PayLabels } from "../pay-account";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import {
  useStore, defaultSettings, TYPES, ORDER_STATUSES, REQUEST_STATUSES, JOB_STATUSES, GARMENTS, normTailor, tailorQueue, commissionRate, commissionOn, payOf,
  type Product, type Tailor, type Order, type CustomRequest, type Settings, type SewJob,
} from "../store";
import { lineText, WORDS_EN } from "../lines";
import "./admin.css";

type Tab = "dashboard" | "users" | "products" | "orders" | "jobs" | "payouts" | "requests" | "tailors" | "messages" | "reviews" | "settings";
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: "📊" },
  { id: "products", label: "Products", icon: "👔" },
  { id: "orders", label: "Orders", icon: "🛍" },
  { id: "jobs", label: "Sewing jobs", icon: "📋" },
  { id: "payouts", label: "Payouts", icon: "💸" },
  { id: "requests", label: "Custom requests", icon: "✂" },
  { id: "tailors", label: "Tailors", icon: "🧵" },
  { id: "messages", label: "Messages", icon: "💬" },
  { id: "users", label: "Users", icon: "👤" },
  { id: "reviews", label: "Reviews", icon: "⭐" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

const money = (n: number) => "₦" + n.toLocaleString("en-NG");
const fmtDate = (s: string) => new Date(s).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
const phoneDigits = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "234" + d.slice(1) : d; };
/** Labels for the payment account cards on the Users tab. */
const ADMIN_PAY: PayLabels = {
  title: "Payment account", none: "No payment account added yet.", add: "Add", edit: "Edit", save: "Save", saving: "Saving…", cancel: "Cancel",
  saved: "Saved.", fail: "Could not save. Check the connection and try again.",
  partial: "Fill in the bank, account name and account number, or leave all three empty.",
  noShop: "This person has no shop yet, so there is no shop record to save the account on.",
  bank: "Bank", accName: "Account name", accNo: "Account number",
};

// resize an uploaded photo so it fits in browser storage
function fileToDataUrl(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
}

export default function Admin() {
  const store = useStore();
  const users = useAuthUser();
  const [uRole, setURole] = useState("all");
  const { products, tailors, orders, requests, settings, jobs, messages, reviews } = store;
  const [authedLocal, setAuthed] = useState(false);
  const cl = store.cloud;
  const authed = cl.enabled ? cl.isAdmin : authedLocal;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState("");
  const [bad, setBad] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard");
  // On phones the tab list sits behind the hamburger button; this tracks whether it is open.
  const [navOpen, setNavOpen] = useState(false);
  // Verification on the Users tab. Badges and ID checks are keyed by account id. Email and phone flags come from an admin-only database function.
  const [badgeMap, setBadgeMap] = useState<Record<string, boolean>>({});
  const [idMap, setIdMap] = useState<Record<string, string>>({});
  const [verifyMap, setVerifyMap] = useState<Record<string, { email_ok: boolean; phone_ok: boolean }>>({});
  const [idReview, setIdReview] = useState<{ uid: string; photo: string | null } | null>(null);
  const [idReviewErr, setIdReviewErr] = useState("");
  useEffect(() => {
    if (!cl.enabled || !authed || tab !== "users") return;
    const u1 = watchCollectionRows("badges", rows => setBadgeMap(Object.fromEntries(rows.map(r => [r.id, !!r.data.approved] as const))));
    const u2 = watchCollectionRows("id_checks", rows => setIdMap(Object.fromEntries(rows.map(r => [r.id, String(r.data.status || "")] as const))));
    const u3 = watchRpc<{ uid: string; email_ok: boolean; phone_ok: boolean }[]>("admin_verification", list => setVerifyMap(Object.fromEntries((list || []).map(x => [x.uid, x] as const))));
    return () => { u1(); u2(); u3(); };
  }, [cl.enabled, authed, tab]);
  async function toggleBadge(uid: string, on: boolean) {
    try {
      if (on) await cloudSave("badges", uid, { approved: true, date: new Date().toISOString() }, uid);
      else await cloudDelete("badges", uid);
    } catch { alert("Could not save the badge. Try again."); }
  }
  async function openIdReview(uid: string) {
    setIdReviewErr("");
    try { const d = await cloudFetchDoc("id_photos", uid); setIdReview({ uid, photo: (d?.photo as string) || null }); }
    catch { setIdReviewErr("Could not load the photo. Try again."); }
  }
  async function decideIdCheck(uid: string, status: "approved" | "rejected") {
    try { await cloudSave("id_checks", uid, { status, date: new Date().toISOString() }, uid); setIdReview(null); }
    catch { setIdReviewErr("Could not save the decision. Try again."); }
  }
  function verifyRow(uid: string) {
    const v = verifyMap[uid]; const st = idMap[uid]; const badge = badgeMap[uid];
    return (
      <div className="ad-verify">
        <span className={v?.email_ok ? "ok" : ""}>{v?.email_ok ? "✓" : "○"} Email</span>
        <span className={v?.phone_ok ? "ok" : ""}>{v?.phone_ok ? "✓" : "○"} Phone</span>
        <span className={badge ? "ok" : ""}>{badge ? "✓" : "○"} Badge</span>
        <span className={st === "approved" ? "ok" : st === "pending" ? "wait" : ""}>ID: {st || "not sent"}</span>
      </div>
    );
  }
  const [toast, setToast] = useState("");
  const [pForm, setPForm] = useState<Product | null>(null);
  const [tForm, setTForm] = useState<{ idx: number; t: Tailor } | null>(null);
  const [q, setQ] = useState("");
  const [thread, setThread] = useState("");
  const [reply, setReply] = useState("");
  const [openJob, setOpenJob] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [sForm, setSForm] = useState<Settings>(settings);
  useEffect(() => setSForm(settings), [settings]);
  const [newPin, setNewPin] = useState("");

  useEffect(() => { try { if (sessionStorage.getItem("aw-admin") === "1") setAuthed(true); } catch {} }, []);
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); };

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (cl.enabled) {
      setBusy(true); setBad(false);
      try { await adminLogin(email, pin); } catch { setBad(true); }
      setBusy(false);
      return;
    }
    if (pin.trim().toLowerCase() === settings.adminPin.trim().toLowerCase()) { setAuthed(true); setBad(false); try { sessionStorage.setItem("aw-admin", "1"); } catch {} }
    else setBad(true);
  }
  function logout() { if (cl.enabled) adminLogout(); setAuthed(false); setPin(""); try { sessionStorage.removeItem("aw-admin"); } catch {} }

  if (!authed) {
    return (
      <div className="ad-login">
        <form onSubmit={login} className="ad-login-card">
          <div className="ad-logo">AW</div>
          <h1>ArewaWear Admin</h1>
          {cl.enabled ? <><p>Sign in with the owner email and password.</p><input type="email" autoFocus autoCapitalize="off" autoComplete="username" value={email} onChange={e => { setEmail(e.target.value); setBad(false); }} placeholder="Email" /></> : <p>Enter your admin PIN to continue.</p>}
          <input type={showPin ? "text" : "password"} autoFocus={!cl.enabled} autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} value={pin} onChange={e => { setPin(e.target.value); setBad(false); }} placeholder={cl.enabled ? "Password" : "Admin PIN"} />
          <label className="ad-show"><input type="checkbox" checked={showPin} onChange={e => setShowPin(e.target.checked)} /> {cl.enabled ? "Show password" : "Show PIN"}</label>
          {bad && <div className="ad-err">{cl.enabled ? "Wrong email or password, or this account is not set up yet." : "Wrong PIN. Try again."}</div>}
          {!cl.enabled && settings.adminPin === defaultSettings.adminPin && <div className="ad-hint">First time? The starting PIN is <b>{defaultSettings.adminPin}</b>. Change it in Settings after you sign in. <button type="button" className="ad-fill" onClick={() => { setPin(defaultSettings.adminPin); setBad(false); }}>Fill it in for me</button></div>}
          <button className="ad-btn primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <a href="/" className="ad-link">← Back to shop</a>
        </form>
      </div>
    );
  }

  /* ---------- products ---------- */
  const emptyProduct = (): Product => ({ id: Math.max(0, ...products.map(p => p.id)) + 1, name: "", type: TYPES[0], price: 0, location: "", seller: "", image: "", tag: "", hidden: false });
  function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!pForm) return;
    const exists = products.some(p => p.id === pForm.id);
    store.saveProducts(exists ? products.map(p => (p.id === pForm.id ? pForm : p)) : [...products, pForm]);
    setPForm(null); say(exists ? "Product updated" : "Product added");
  }
  async function pickImage(f?: File) {
    if (!f || !pForm) return;
    try { setPForm({ ...pForm, image: await fileToDataUrl(f) }); } catch { say("Could not read that image"); }
  }
  const delProduct = (id: number) => { if (confirm("Delete this product?")) { store.saveProducts(products.filter(p => p.id !== id)); say("Product deleted"); } };

  /* ---------- tailors ---------- */
  const emptyTailor = (): Tailor => normTailor({ name: "" });
  function saveTailor(e: React.FormEvent) {
    e.preventDefault();
    if (!tForm) return;
    const t = { ...tForm.t, initials: tForm.t.initials || tForm.t.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase() };
    store.saveTailors(tForm.idx >= 0 ? tailors.map((x, i) => (i === tForm.idx ? t : x)) : [...tailors, t]);
    setTForm(null); say("Tailor saved");
  }

  /* ---------- orders / requests ---------- */
  const setOrder = (id: string, patch: Partial<Order>) => store.saveOrders(orders.map(o => (o.id === id ? { ...o, ...patch } : o)));
  const setRequest = (id: string, patch: Partial<CustomRequest>) => store.saveRequests(requests.map(r => (r.id === id ? { ...r, ...patch } : r)));

  /* ---------- settings ---------- */
  function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    store.saveSettings({ ...sForm, whatsapp: sForm.whatsapp.replace(/\D/g, ""), adminPin: newPin.trim() ? newPin.trim() : sForm.adminPin });
    setNewPin(""); say("Settings saved");
  }
  function download() {
    const b = new Blob([store.exportAll()], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `arewawear-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  }
  async function doImport(f?: File) {
    if (!f) return;
    try { store.importAll(await f.text()); say("Backup restored"); } catch { say("That file is not a valid backup"); }
  }

  const revenue = orders.filter(o => o.status !== "cancelled").reduce((n, o) => n + o.total, 0);
  // your percentage of orders and sewing jobs that are not cancelled, and what sellers and tailors receive after it
  const notCancelled = (s: string) => s !== "cancelled";
  const orderGoods = (o: Order) => o.total - (o.fee ?? 0);
  const orderCut = (o: Order) => commissionOn(orderGoods(o), typeof o.commissionPct === "number" ? o.commissionPct : commissionRate(settings));
  const jobCut = (j: SewJob) => commissionOn(j.price, typeof j.commissionPct === "number" ? j.commissionPct : commissionRate(settings));
  const yourCut = orders.filter(o => notCancelled(o.status)).reduce((n, o) => n + orderCut(o), 0) + jobs.filter(j => notCancelled(j.status)).reduce((n, j) => n + jobCut(j), 0);
  const goodsSold = orders.filter(o => notCancelled(o.status)).reduce((n, o) => n + orderGoods(o), 0) + jobs.filter(j => notCancelled(j.status)).reduce((n, j) => n + j.price, 0);
  const sellersShare = goodsSold - yourCut;
  // What the admin pays each seller and tailor. Transfers only: cash is paid straight to the seller or tailor.
  // A row's fee is your percentage of that row's amount. "Paid" is set when a buyer taps I have paid, or when you mark it.
  type PayoutRow = { id: string; date: string; what: string; gross: number; fee: number; net: number; pct: number; paid: boolean };
  type Payee = { key: string; role: "seller" | "tailor"; name: string; bank: { bankName: string; accountName: string; accountNumber: string } | null; rows: PayoutRow[] };
  const payees: Payee[] = (() => {
    const map = new Map<string, Payee>();
    const add = (role: "seller" | "tailor", name: string, row: PayoutRow) => {
      const key = role + "|" + name;
      let p = map.get(key);
      if (!p) {
        const acc = role === "seller" ? store.stores.find(s => s.name === name) : tailors.find(x => x.name === name)?.pay;
        p = { key, role, name, bank: acc && acc.bankName && acc.accountNumber ? { bankName: acc.bankName, accountName: acc.accountName, accountNumber: acc.accountNumber } : null, rows: [] };
        map.set(key, p);
      }
      p.rows.push(row);
    };
    const pctOf = (x: { commissionPct?: number }) => (typeof x.commissionPct === "number" ? x.commissionPct : commissionRate(settings));
    for (const o of orders) {
      if (o.status === "cancelled" || o.payMethod === "cash") continue;
      const bySeller = new Map<string, number>();
      for (const i of o.items) bySeller.set(i.seller ?? "", (bySeller.get(i.seller ?? "") ?? 0) + i.price * i.qty);
      bySeller.forEach((gross, seller) => {
        if (!seller) return;
        const pct = pctOf(o);
        const fee = commissionOn(gross, pct);
        add("seller", seller, { id: o.id, date: o.date, what: "Order", gross, fee, net: gross - fee, pct, paid: !!o.paid });
      });
    }
    for (const j of jobs) {
      if (j.status === "cancelled" || j.payMethod === "cash" || !(j.payNow > 0)) continue;
      const pct = pctOf(j);
      const fee = commissionOn(j.payNow, pct);
      add("tailor", j.tailor, { id: j.id, date: j.date, what: j.payPlan === "deposit" ? "Deposit" : "Sewing", gross: j.payNow, fee, net: j.payNow - fee, pct, paid: !!j.paid });
    }
    return Array.from(map.values()).sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "seller" ? -1 : 1));
  })();
  const readyNet = (p: Payee) => p.rows.filter(r => r.paid).reduce((n, r) => n + r.net, 0);
  const waitNet = (p: Payee) => p.rows.filter(r => !r.paid).reduce((n, r) => n + r.net, 0);
  const readyAll = payees.reduce((n, p) => n + readyNet(p), 0);
  const waitAll = payees.reduce((n, p) => n + waitNet(p), 0);
  const newOrders = orders.filter(o => o.status === "new").length;
  const newReq = requests.filter(r => r.status === "new").length;
  const newJobs = jobs.filter(j => j.status === "new").length;
  // one conversation per customer per tailor (customers are told apart by an anonymous id in cloud mode)
  const tkey = (m: { tailor: string; uid?: string; by?: string }) => `${m.tailor}|${m.uid || ""}|${m.by || ""}`;
  type Conv = { key: string; tailor: string; uid: string; by: string; list: typeof messages };
  const convMap = new Map<string, Conv>();
  for (const m of messages) {
    const k = tkey(m);
    const c: Conv = convMap.get(k) ?? { key: k, tailor: m.tailor, uid: m.uid || "", by: m.by || "", list: [] };
    c.list.push(m);
    convMap.set(k, c);
  }
  const convs: Conv[] = Array.from(convMap.values())
    .sort((a, b) => (a.list[a.list.length - 1].date < b.list[b.list.length - 1].date ? 1 : -1));
  const waiting = convs.filter(c => c.list[c.list.length - 1].from === "user").length;
  const activeConv = convs.find(c => c.key === thread) ?? convs[0];
  const activeThread = activeConv?.tailor || "";
  const threadMsgs = activeConv?.list ?? [];
  const setJob = (id: string, patch: Partial<SewJob>) => store.saveJobs(jobs.map(j => (j.id === id ? { ...j, ...patch } : j)));
  function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim() || !activeThread) return;
    store.addMessage({ tailor: activeThread, uid: activeConv?.uid, by: activeConv?.by, from: "tailor", text: reply.trim() });
    setReply("");
  }
  const shown = products.filter(p => (p.name + p.seller + p.location).toLowerCase().includes(q.toLowerCase()));

  if (cl.enabled && !cl.seeded) {
    return (
      <div className="ad-login">
        <div className="ad-login-card">
          <div className="ad-logo">AW</div>
          <h1>One last step</h1>
          <p>Supabase is connected, but the shop is empty online. Publish the starter products, tailors and reviews so every customer can see them. You can edit everything afterwards.</p>
          <button className="ad-btn primary" disabled={busy} onClick={async () => { setBusy(true); await cl.publish(); setBusy(false); }}>{busy ? "Publishing…" : "Publish starter shop"}</button>
          <button className="ad-link" style={{ background: "none", border: 0, cursor: "pointer" }} onClick={logout}>Sign out</button>
        </div>
      </div>
    );
  }

  return (
    <div className="ad-shell">
      <aside className={navOpen ? "ad-side open" : "ad-side"}>
        <div className="ad-brand"><span className="ad-logo sm">AW</span> ArewaWear <small>Admin</small></div>
        <button className="ad-burger" type="button" aria-label={navOpen ? "Close menu" : "Open menu"} aria-expanded={navOpen} onClick={() => setNavOpen(o => !o)}>
          {navOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="ad-menu">
          <nav>
            {TABS.map(t => (
              <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => { setTab(t.id); setNavOpen(false); }}>
                <span>{t.icon}</span> {t.label}
                {t.id === "orders" && newOrders > 0 && <b>{newOrders}</b>}
                {t.id === "requests" && newReq > 0 && <b>{newReq}</b>}
                {t.id === "jobs" && newJobs > 0 && <b>{newJobs}</b>}
                {t.id === "messages" && waiting > 0 && <b>{waiting}</b>}
              </button>
            ))}
          </nav>
          <div className="ad-side-foot"><a href="/">🌐 View shop</a><button onClick={logout}>Sign out</button></div>
        </div>
      </aside>
      {navOpen && <div className="ad-scrim" onClick={() => setNavOpen(false)} />}

      <main className="ad-main">
        {tab === "dashboard" && (
          <section>
            <h1>Dashboard</h1>
            <div className="ad-stats">
              <div><small>Products</small><strong>{products.filter(p => !p.hidden).length}<em> / {products.length}</em></strong><span>visible</span></div>
              <div><small>Tailors</small><strong>{tailors.length}</strong><span>listed</span></div>
              <div><small>New orders</small><strong>{newOrders}</strong><span>{orders.length} total</span></div>
              <div><small>New sewing jobs</small><strong>{newJobs}</strong><span>{jobs.length} total</span></div>
              <div><small>Custom requests</small><strong>{newReq}</strong><span>{requests.length} total</span></div>
              <div className="wide"><small>Order value (not cancelled)</small><strong>{money(revenue)}</strong><span>from app orders</span></div>
              <div><small>Your share ({commissionRate(settings)}%)</small><strong>{money(yourCut)}</strong><span>from orders and sewing jobs</span></div>
              <div><small>Sellers and tailors receive</small><strong>{money(sellersShare)}</strong><span>after your share</span></div>
            </div>
            <h2>Latest orders</h2>
            {orders.length === 0 ? <div className="ad-empty">No orders yet. They appear here when a customer places an order from the bag.</div> :
              <div className="ad-list">{orders.slice(0, 5).map(o => (
                <div className="ad-row" key={o.id}><div><strong>{o.id}</strong><small>{fmtDate(o.date)} · {o.items.length} item(s)</small></div><div className="r"><strong>{money(o.total)}</strong><span className={"pill " + o.status.replace(" ", "-")}>{o.status}</span></div></div>
              ))}</div>}
          </section>
        )}

        {tab === "products" && (
          <section>
            <div className="ad-head"><h1>Products</h1><button className="ad-btn primary" onClick={() => setPForm(emptyProduct())}>+ Add product</button></div>
            <input className="ad-search" placeholder="Search products…" value={q} onChange={e => setQ(e.target.value)} />
            <div className="ad-grid">
              {shown.map(p => (
                <article className={"ad-card" + (p.hidden ? " off" : "")} key={p.id}>
                  <div className="ad-thumb">{p.image ? <img src={p.image} alt="" /> : <span>No photo</span>}{p.hidden && <em>Hidden</em>}</div>
                  <div className="ad-card-b">
                    <strong>{p.name}</strong>
                    <small>{p.type} · {p.location} · {p.seller}</small>
                    <div className="ad-price">{money(p.price)} {p.tag && <span className="tag">{p.tag}</span>}</div>
                    <div className="ad-actions">
                      <button onClick={() => setPForm(p)}>Edit</button>
                      <button onClick={() => store.saveProducts(products.map(x => (x.id === p.id ? { ...x, hidden: !x.hidden } : x)))}>{p.hidden ? "Show" : "Hide"}</button>
                      <button className="danger" onClick={() => delProduct(p.id)}>Delete</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {shown.length === 0 && <div className="ad-empty">No products found.</div>}
          </section>
        )}

        {tab === "orders" && (
          <section>
            <h1>Orders</h1>
            {orders.length === 0 ? <div className="ad-empty">No orders yet. They appear here when a customer places an order from the bag.</div> :
              <div className="ad-list">{orders.map(o => (
                <div className="ad-order" key={o.id}>
                  <div className="ad-order-h"><div><strong>{o.id}</strong><small>{fmtDate(o.date)} · {o.payMethod === "cash" ? "cash on delivery or pickup" : o.paid ? "✅ paid" : "⏳ not marked paid"}</small></div><strong>{money(o.total)}</strong></div>
                  <ul>{o.items.map((i, k) => <li key={k}>{i.name} <small>({lineText(i, WORDS_EN)})</small>{i.yard ? "" : ` × ${i.qty}`} <span>{money(i.price * i.qty)}</span></li>)}</ul>
                  <div className="ad-order-f">
                    <select value={o.status} onChange={e => setOrder(o.id, { status: e.target.value as Order["status"] })} className={"pill " + o.status}>{ORDER_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
                    {o.payMethod !== "cash" && <button onClick={() => setOrder(o.id, { paid: !o.paid })}>{o.paid ? "Mark unpaid" : "Mark paid"}</button>}
                    <button className="danger" onClick={() => { if (confirm("Delete this order?")) store.saveOrders(orders.filter(x => x.id !== o.id)); }}>Delete</button>
                  </div>
                </div>
              ))}</div>}
          </section>
        )}

        {tab === "requests" && (
          <section>
            <h1>Custom clothing requests</h1>
            {requests.length === 0 ? <div className="ad-empty">No requests yet. They appear when a customer submits the custom-clothing form.</div> :
              <div className="ad-list">{requests.map(r => (
                <div className="ad-order" key={r.id}>
                  <div className="ad-order-h"><div><strong>{r.name || "(no name)"}</strong><small>{r.id} · {fmtDate(r.date)}</small></div><strong>{r.garment || "—"}</strong></div>
                  <div className="ad-kv">
                    {r.phone && <p><b>Phone</b> {r.phone}</p>}
                    {r.location && <p><b>Location</b> {r.location}</p>}
                    {r.tailor && <p><b>Tailor</b> {r.tailor}</p>}
                    {r.measurements && <p><b>Measurements</b> {r.measurements}</p>}
                    {r.details && <p><b>Details</b> {r.details}</p>}
                  </div>
                  <div className="ad-order-f">
                    <select value={r.status} onChange={e => setRequest(r.id, { status: e.target.value as CustomRequest["status"] })} className={"pill " + r.status.replace(" ", "-")}>{REQUEST_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
                    {r.phone && <a className="ad-btn" href={`tel:+${phoneDigits(r.phone)}`}>📞 Call</a>}
                    <button className="danger" onClick={() => { if (confirm("Delete this request?")) store.saveRequests(requests.filter(x => x.id !== r.id)); }}>Delete</button>
                  </div>
                </div>
              ))}</div>}
          </section>
        )}

        {tab === "tailors" && (
          <section>
            <div className="ad-head"><h1>Tailors</h1><button className="ad-btn primary" onClick={() => setTForm({ idx: -1, t: emptyTailor() })}>+ Add tailor</button></div>
            <div className="ad-grid">
              {tailors.map((t, i) => (
                <article className="ad-card" key={t.name + i}>
                  <div className="ad-card-b">
                    <div className="ad-av">{t.initials}</div>
                    <strong>{t.name}</strong>
                    <small>{t.city}</small>
                    <small>{t.specialty}</small>
                    <div className="ad-price">★ {t.rating} <span className="tag">{tailorQueue(t, jobs)} in queue</span> <span className="tag">{t.avgDays} days/cloth</span>{!t.accepting && <span className="tag off">busy</span>}</div>
                    <div className="ad-actions">
                      <button onClick={() => setTForm({ idx: i, t })}>Edit</button>
                      <button className="danger" onClick={() => { if (confirm("Delete this tailor?")) store.saveTailors(tailors.filter((_, k) => k !== i)); }}>Delete</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === "jobs" && (
          <section>
            <h1>Sewing jobs</h1>
            {jobs.length === 0 ? <div className="ad-empty">No sewing jobs yet. They appear when a customer finishes “Give this tailor my cloth”.</div> :
              <div className="ad-list">{jobs.map(j => (
                <div className="ad-order" key={j.id}>
                  <div className="ad-order-h"><div><strong>{j.name} → {j.tailor}</strong><small>{j.id} · {fmtDate(j.date)}</small></div><strong>{money(j.total)}</strong></div>
                  <div className="ad-kv">
                    <p><b>Outfit</b> {j.garment}{j.notes ? " — " + j.notes : ""}</p>
                    <p><b>Phone</b> {j.phone}</p>
                    <p><b>Cloth</b> {j.handover === "dropoff" ? "Customer brings it to the tailor" : "Collect from the customer"}</p>
                    <p><b>Payment</b> {j.payMethod} · {j.payPlan}{j.payNow ? " · due now " + money(j.payNow) : ""} · {j.paid ? "✅ paid" : "⏳ not marked paid"}</p>
                    <p><b>Delivery</b> {j.delivery === "pickup" ? "Customer picks up" : "Deliver to: " + j.address + " (+" + money(j.fee) + ")"}</p>
                    {openJob === j.id && <p><b>Measurements</b> {j.tailorMeasures ? "Tailor will measure the customer" : (Object.entries(j.measurements) as [string, string][]).map(([k, v]) => `${k} ${v}"`).join(" · ") || "—"}</p>}
                  </div>
                  <div className="ad-order-f">
                    <select value={j.status} onChange={e => setJob(j.id, { status: e.target.value as SewJob["status"] })} className={"pill " + j.status.replace(" ", "-")}>{JOB_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
                    <button onClick={() => setJob(j.id, { paid: !j.paid })}>{j.paid ? "Mark unpaid" : "Mark paid"}</button>
                    <button onClick={() => setOpenJob(openJob === j.id ? "" : j.id)}>{openJob === j.id ? "Hide sizes" : "Show sizes"}</button>
                    <a className="ad-btn" href={`tel:+${phoneDigits(j.phone)}`}>📞 Call</a>
                    <button className="danger" onClick={() => { if (confirm("Delete this job?")) store.saveJobs(jobs.filter(x => x.id !== j.id)); }}>Delete</button>
                  </div>
                </div>
              ))}</div>}
          </section>
        )}

        {tab === "payouts" && (
          <section>
            <h1>Payouts</h1>
            <p className="ad-note">Buyers pay the ArewaWear account. Pay each seller and tailor to the bank details they gave you, after your fee. Cash sales are settled directly between the buyer and the seller or tailor, so they are not listed. Check your bank before you pay out: “paid” is set when a buyer taps I have paid, or when you mark it on Orders or Sewing jobs. A sewing deposit counts at the deposit amount only, because the app does not track the balance yet.</p>
            <div className="ad-stats">
              <div><small>Ready to pay out</small><strong>{money(readyAll)}</strong><span>paid, after your fee</span></div>
              <div><small>Waiting for payment</small><strong>{money(waitAll)}</strong><span>not paid yet, after your fee</span></div>
            </div>
            {payees.length === 0 ? <div className="ad-empty">No transfer orders or sewing payments yet.</div> :
              <div className="ad-list">{payees.map(p => (
                <div className="ad-order" key={p.key}>
                  <div className="ad-order-h"><div><strong>{p.name}</strong><small>{p.role === "seller" ? "Seller" : "Tailor"} · {p.rows.length} payment(s)</small></div><strong>{money(readyNet(p))}</strong></div>
                  <div className="ad-kv">
                    {p.bank
                      ? <p><b>Bank</b> {p.bank.bankName} · {p.bank.accountName} · {p.bank.accountNumber}</p>
                      : <p><b>Bank</b> No payment details yet. They add them in their account.</p>}
                    <p><b>Ready to pay</b> {money(readyNet(p))}</p>
                    <p><b>Waiting</b> {money(waitNet(p))}</p>
                    {p.rows.map(r => (
                      <p key={r.id}><b>{r.id}</b> {fmtDate(r.date)} · {r.what} {money(r.gross)} − fee {money(r.fee)} ({r.pct}%) = {money(r.net)} · {r.paid ? "✅ paid" : "⏳ not paid"}</p>
                    ))}
                  </div>
                </div>
              ))}</div>}
          </section>
        )}

        {tab === "messages" && (
          <section>
            <h1>Messages</h1>
            <div className="ad-chatbox">
              <div className="ad-threads">{convs.length === 0 && <div className="ad-empty">No conversations yet.</div>}{convs.map(c => <button key={c.key} className={c.key === activeConv?.key ? "on" : ""} onClick={() => setThread(c.key)}>{c.tailor}{c.by ? ` · ${c.by}` : c.uid ? ` · customer …${c.uid.slice(-4)}` : ""}<b>{c.list.length}</b></button>)}</div>
              <div className="ad-thread">
                <div className="ad-thread-list">
                  {threadMsgs.length === 0 && <div className="ad-empty">Pick a conversation on the left.</div>}
                  {threadMsgs.map(m => <div key={m.id} className={m.from === "tailor" ? "bub me" : "bub"}>{m.text}<small>{m.from === "user" ? "Customer" : m.auto ? "Auto-reply" : "You"} · {fmtDate(m.date)}</small></div>)}
                </div>
                <form className="ad-reply" onSubmit={sendReply}><input value={reply} onChange={e => setReply(e.target.value)} placeholder={`Reply as ${activeThread || "the tailor"}…`} disabled={!activeConv} /><button className="ad-btn primary">Send</button></form>
              </div>
            </div>
          </section>
        )}

        {tab === "users" && (
          <section>
            <h1>Users</h1>
            <p className="ad-note">People who created an account in the app. {cl.enabled ? "" : "Until a backend is connected, you only see accounts created on this device."}</p>
            <div className="ad-actions">
              {["all", "buyer", "seller", "tailor"].map(r => <button key={r} className={"ad-btn" + (uRole === r ? " primary" : "")} onClick={() => setURole(r)}>{r === "all" ? "All" : r[0].toUpperCase() + r.slice(1)} ({r === "all" ? users.accounts.length : users.accounts.filter(a => a.role === r).length})</button>)}
            </div>
            {users.accounts.filter(a => uRole === "all" || a.role === uRole).length === 0 ? <div className="ad-empty">No accounts yet.</div> :
              <div className="ad-list">{users.accounts.filter(a => uRole === "all" || a.role === uRole).map(a => (
                <div className="ad-order" key={a.id}>
                  <div className="ad-order-h"><div><strong>{a.username}</strong><small>{a.role} · joined {fmtDate(a.date)}</small></div><strong>{[a.state, a.country].filter(Boolean).join(", ")}</strong></div>
                  <p style={{ margin: "10px 0 0", fontSize: 14, lineHeight: 1.7 }}>{a.email}<br />{a.phone}<br />Born {a.dob}<br />{a.address}{a.city ? `, ${a.city}` : ""}</p>
                  {verifyRow(a.id)}
                  <PayAccountCard current={payOf(a, store.stores, store.tailors)} onSave={pay => (a.role === "buyer" ? users.savePay(a, pay) : store.savePayFor(a, pay))} L={ADMIN_PAY} />
                  <div className="ad-order-f">
                    <a className="ad-btn" href={`tel:+${a.phone.replace(/\D/g, "")}`}>Call</a>
                    <button className="ad-btn" onClick={() => toggleBadge(a.id, !badgeMap[a.id])}>{badgeMap[a.id] ? "Remove badge" : "Approve badge"}</button>
                    {idMap[a.id] && <button className="ad-btn" onClick={() => openIdReview(a.id)}>Review ID</button>}
                    <button className="danger" onClick={() => { if (confirm("Delete this account?")) users.remove(a.id); }}>Delete</button>
                  </div>
                  {idReview?.uid === a.id && (
                    <div className="ad-review">
                      {idReview.photo ? <img src={idReview.photo} alt={`ID photo of ${a.username}`} /> : <div className="ad-empty">No ID photo found.</div>}
                      {idReviewErr && <div className="ad-empty">{idReviewErr}</div>}
                      <div className="ad-order-f">
                        <button className="ad-btn" onClick={() => decideIdCheck(a.id, "approved")}>Approve ID</button>
                        <button className="danger" onClick={() => decideIdCheck(a.id, "rejected")}>Reject ID</button>
                        <button className="ad-btn" onClick={() => setIdReview(null)}>Close</button>
                      </div>
                    </div>
                  )}
                </div>
              ))}</div>}
          </section>
        )}

        {tab === "reviews" && (
          <section>
            <h1>Reviews</h1>
            {reviews.length === 0 ? <div className="ad-empty">No reviews yet.</div> :
              <div className="ad-list">{reviews.map(r => (
                <div className="ad-order" key={r.id}>
                  <div className="ad-order-h"><div><strong>{r.name} → {r.tailor}</strong><small>{r.date}{r.sample ? " · sample" : ""}</small></div><strong>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</strong></div>
                  <p style={{ margin: "10px 0 0", fontSize: 14 }}>{r.comment}</p>
                  <div className="ad-order-f"><button className="danger" onClick={() => { if (confirm("Delete this review?")) store.saveReviews(reviews.filter(x => x.id !== r.id)); }}>Delete</button></div>
                </div>
              ))}</div>}
          </section>
        )}

        {tab === "settings" && (
          <section>
            <h1>Settings</h1>
            <form className="ad-form wide" onSubmit={saveSettings}>
              <label>Support phone number for calls (with country code, digits only)
                <input value={sForm.whatsapp} onChange={e => setSForm({ ...sForm, whatsapp: e.target.value })} placeholder="2348012345678" />
              </label>
              <label>Top announcement (English) — leave empty for the default
                <input value={sForm.announcementEn} onChange={e => setSForm({ ...sForm, announcementEn: e.target.value })} placeholder="Free delivery in Kano this week!" />
              </label>
              <label>Top announcement (Hausa)
                <input value={sForm.announcementHa} onChange={e => setSForm({ ...sForm, announcementHa: e.target.value })} placeholder="Isarwa kyauta a Kano a wannan makon!" />
              </label>
              <label>Bank name (shown to customers who pay by transfer)
                <input value={sForm.bankName} onChange={e => setSForm({ ...sForm, bankName: e.target.value })} placeholder="e.g. GTBank" />
              </label>
              <label>Account name
                <input value={sForm.accountName} onChange={e => setSForm({ ...sForm, accountName: e.target.value })} />
              </label>
              <label>Account number
                <input inputMode="numeric" value={sForm.accountNumber} onChange={e => setSForm({ ...sForm, accountNumber: e.target.value })} />
              </label>
              <label>Delivery fee (₦)
                <input type="number" min="0" value={sForm.deliveryFee} onChange={e => setSForm({ ...sForm, deliveryFee: Number(e.target.value) })} />
              </label>
              <label>Your percentage on each transaction (%)
                <input type="number" min="0" max="100" step="1" value={sForm.commissionPct} onChange={e => setSForm({ ...sForm, commissionPct: Number(e.target.value) })} />
              </label>
              {!cl.enabled && <label>Change admin PIN (leave empty to keep the current one)
                <input type="password" value={newPin} onChange={e => setNewPin(e.target.value)} placeholder="New PIN" />
              </label>}
              <button className="ad-btn primary">Save settings</button>
            </form>

            <h2>Backup &amp; restore</h2>
            <p className="ad-note">{cl.enabled ? "Your shop data is stored online in Supabase and shared with everyone. Download a backup now and then to be safe." : "Your shop data is saved on this device’s browser/app."} Download a backup regularly, and use it to move your data to another phone or computer.</p>
            <div className="ad-actions big">
              <button className="ad-btn" onClick={download}>⬇ Download backup</button>
              <button className="ad-btn" onClick={() => importRef.current?.click()}>⬆ Restore backup</button>
              <input ref={importRef} type="file" accept="application/json" hidden onChange={e => { doImport(e.target.files?.[0]); e.target.value = ""; }} />
              <button className="ad-btn danger" onClick={() => { if (confirm("Reset products, tailors, orders and requests to the starting data?")) { store.resetAll(); say("Reset done"); } }}>Reset to starting data</button>
            </div>
          </section>
        )}
      </main>

      {/* product form */}
      {pForm && (
        <div className="ad-modal" onClick={() => setPForm(null)}>
          <form className="ad-form" onClick={e => e.stopPropagation()} onSubmit={saveProduct}>
            <h2>{products.some(p => p.id === pForm.id) ? "Edit product" : "Add product"}</h2>
            <div className="ad-img">
              {pForm.image ? <img src={pForm.image} alt="" /> : <span>No photo</span>}
              <div>
                <button type="button" className="ad-btn" onClick={() => fileRef.current?.click()}>Upload photo</button>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => { pickImage(e.target.files?.[0]); e.target.value = ""; }} />
                <input placeholder="…or paste image link" value={pForm.image.startsWith("data:") ? "" : pForm.image} onChange={e => setPForm({ ...pForm, image: e.target.value })} />
              </div>
            </div>
            <label>Name<input required value={pForm.name} onChange={e => setPForm({ ...pForm, name: e.target.value })} /></label>
            <div className="two">
              <label>Category<select value={pForm.type} onChange={e => setPForm({ ...pForm, type: e.target.value })}>{TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
              <label>Price (₦)<input required type="number" min="0" value={pForm.price} onChange={e => setPForm({ ...pForm, price: Number(e.target.value) })} /></label>
            </div>
            <div className="two">
              <label>Seller / tailor<input required value={pForm.seller} onChange={e => setPForm({ ...pForm, seller: e.target.value })} /></label>
              <label>Location<input required value={pForm.location} onChange={e => setPForm({ ...pForm, location: e.target.value })} /></label>
            </div>
            <label>Label (e.g. New arrival, Bestseller)<input value={pForm.tag} onChange={e => setPForm({ ...pForm, tag: e.target.value })} /></label>
            <label className="chk"><input type="checkbox" checked={!!pForm.hidden} onChange={e => setPForm({ ...pForm, hidden: e.target.checked })} /> Hide from the shop</label>
            <div className="ad-actions big"><button type="button" className="ad-btn" onClick={() => setPForm(null)}>Cancel</button><button className="ad-btn primary">Save</button></div>
          </form>
        </div>
      )}

      {/* tailor form */}
      {tForm && (
        <div className="ad-modal" onClick={() => setTForm(null)}>
          <form className="ad-form" onClick={e => e.stopPropagation()} onSubmit={saveTailor}>
            <h2>{tForm.idx >= 0 ? "Edit tailor" : "Add tailor"}</h2>
            <label>Name<input required value={tForm.t.name} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, name: e.target.value } })} /></label>
            <label>City &amp; state<input required value={tForm.t.city} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, city: e.target.value } })} /></label>
            <label>Specialty<input required value={tForm.t.specialty} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, specialty: e.target.value } })} /></label>
            <div className="two">
              <label>Rating<input value={tForm.t.rating} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, rating: e.target.value } })} /></label>
              <label>Orders done (e.g. 120+)<input value={tForm.t.jobs} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, jobs: e.target.value } })} /></label>
            </div>
            <div className="two">
              <label>Phone (digits)<input inputMode="tel" value={tForm.t.phone} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, phone: e.target.value } })} placeholder="2348012345678" /></label>
              <label>Workshop address<input value={tForm.t.address} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, address: e.target.value } })} /></label>
            </div>
            <div className="two">
              <label>Clothes already in queue<input type="number" min="0" value={tForm.t.queueBase} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, queueBase: Number(e.target.value) } })} /></label>
              <label>Average days per cloth<input type="number" min="1" value={tForm.t.avgDays} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, avgDays: Number(e.target.value) } })} /></label>
            </div>
            <div className="two">
              <label>People sewing at once<input type="number" min="1" value={tForm.t.workers} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, workers: Number(e.target.value) } })} /></label>
              <label className="chk"><input type="checkbox" checked={tForm.t.accepting} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, accepting: e.target.checked } })} /> Taking new work</label>
            </div>
            <div className="pricegrid">
              {GARMENTS.map(g => <label key={g}>{g} (₦)<input type="number" min="0" value={tForm.t.prices[g] ?? 0} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, prices: { ...tForm.t.prices, [g]: Number(e.target.value) } } })} /></label>)}
            </div>
            <label>Initials (optional)<input maxLength={2} value={tForm.t.initials} onChange={e => setTForm({ ...tForm, t: { ...tForm.t, initials: e.target.value.toUpperCase() } })} /></label>
            <div className="ad-actions big"><button type="button" className="ad-btn" onClick={() => setTForm(null)}>Cancel</button><button className="ad-btn primary">Save</button></div>
          </form>
        </div>
      )}

      {toast && <div className="ad-toast">{toast}</div>}
    </div>
  );
}
