"use client";

import "./tailor.css";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { GARMENTS, JOB_STATUSES, useStore, commissionRate, commissionOn, type JobStatus, type SewJob, type Tailor, type TailorPay } from "../store";
import { useAuthUser } from "../auth";
import { AppLoader } from "../app-loader";

type Lang = "en" | "ha";
const L = {
  en: {
    title: "My Shop", main: "Main page", signOut: "Sign out", needSignIn: "Please sign in to open your shop.", goMain: "Go to main page", notTailor: "This page is for tailor accounts.", loading: "Loading…",
    orders: "Orders", work: "My work", chats: "Chats", pay: "Payments", profile: "Profile",
    setupH: "Finish setting up your shop", setupP: "Customers can send you cloth once your shop is open.", chk1: "Days per cloth and number of workers", chk2: "Prices for each outfit", chk3: "Payment details",
    openShop: "Open my shop for orders", shopOpen: "Your shop is open for orders", closed: "Not open for orders yet",
    noOrders: "No orders yet. They will appear here when customers send you cloth.", paid: "Paid", waitPay: "Waiting for ArewaWear to confirm payment", customer: "Customer", sizes: "Measurements", measureMe: "Customer wants you to measure them", total: "Total", payNow: "Paid now", delivery: "Delivery", pickup: "Pickup", whatsapp: "Call", status: "Status",
    kindLbl: "Type", kindWork: "Finished work", kindMono: "Monogram (initials)", needPrice: "Enter the price of one piece.",
    workH: "Post your finished clothes", workP: "Photos appear on the main page and on your public page so new customers can see your work.", photo: "Choose photo", whatIs: "What is it? (e.g. Babban riga, white)", priceOpt: "Price in ₦ (optional)", post: "Post", del: "Delete", noWork: "No posts yet.", needPhoto: "Choose a photo first.", needTitle: "Write a short title.", sewnHint: "Add a photo of the finished cloth. The customer sees it under My sewn cloth in their account.", sewnAdd: "Add photo", sewnChange: "Change photo", sewnRemove: "Remove photo", sewnFail: "Could not save the photo. Try a smaller one.",
    noChats: "No messages yet. Customers who chat with your shop will appear here.", reply: "Write a reply…", send: "Send", guest: "Guest customer",
    payH: "Where ArewaWear pays you", bank: "Bank name", accName: "Account name", accNo: "Account number", cash: "Accept cash when the customer collects or receives the clothes", dep: "Deposit to start sewing (%)", payNote: "Customers pay ArewaWear. ArewaWear pays your sewing to these details after its fee.",
    save: "Save", saved: "Saved",
    qTitle: "Your queue and timing", qHint: "Customers see these numbers when they choose your shop. Change them whenever your work load changes.", clothDays: "Days to sew this cloth", qFail: "Could not save. Check your connection and try again.",
    shopName: "Shop name", specialty: "What you sew (e.g. Babban riga, Kaftan)", bio: "About your shop", city: "City / State", address: "Workshop address", phone: "Phone / WhatsApp number",
    days: "Days to finish one cloth", workers: "People sewing at the same time", queue: "Clothes already waiting", prices: "Sewing price for each outfit (₦)", splitNote: "ArewaWear fees: {fee}. You receive {net}.",
    garments: ["Babban riga", "Kaftan / Senator", "Women's traditional wear", "Other custom outfit"],
    errName: "Enter your shop name.", errDays: "Days must be between 1 and 60.", errTaken: "That shop name is already used. Choose another.", errPrice: "Enter a price for every outfit.", errBank: "Enter bank name, account name and account number.",
  },
  ha: {
    title: "Shagona", main: "Babban shafi", signOut: "Fita", needSignIn: "Shiga don buɗe shagonka.", goMain: "Je babban shafi", notTailor: "Wannan shafi na asusun tela ne.", loading: "Ana lodi…",
    orders: "Oda", work: "Ayyukana", chats: "Hira", pay: "Biyan kuɗi", profile: "Bayani",
    setupH: "Kammala shirya shagonka", setupP: "Kwastomomi za su iya turo maka yadi idan shagonka a buɗe yake.", chk1: "Kwanakin dinki da adadin masu dinki", chk2: "Farashin kowane irin dinki", chk3: "Bayanan biyan kuɗi",
    openShop: "Buɗe shagona don oda", shopOpen: "Shagonka a buɗe yake don oda", closed: "Ba a buɗe don oda ba tukuna",
    noOrders: "Babu oda tukuna. Za su bayyana a nan idan kwastomomi sun turo maka yadi.", paid: "An biya", waitPay: "Ana jiran ArewaWear ya tabbatar da biya", customer: "Kwastoma", sizes: "Ma'auni", measureMe: "Kwastoma yana so ka auna shi", total: "Jimla", payNow: "An biya yanzu", delivery: "Kai gida", pickup: "Ɗauka da kansa", whatsapp: "Call", status: "Matsayi",
    kindLbl: "Nau'i", kindWork: "Aikin da ka gama", kindMono: "Monogram (harafin suna)", needPrice: "Rubuta farashin yanki ɗaya.",
    workH: "Saka dinkunan da ka gama", workP: "Hotunan za su bayyana a babban shafi da kuma a shafinka don sabbin kwastomomi su ga aikinka.", photo: "Zaɓi hoto", whatIs: "Menene wannan? (misali Babban riga, fari)", priceOpt: "Farashi a ₦ (ba dole ba)", post: "Saka", del: "Share", noWork: "Babu abin da aka saka tukuna.", needPhoto: "Zaɓi hoto tukuna.", needTitle: "Rubuta ɗan taken.", sewnHint: "Ƙara hoton kayan da aka gama dinkinsa. Kwastoma zai gan shi a asusunsa ƙarƙashin Kayana da aka dinka.", sewnAdd: "Ƙara hoto", sewnChange: "Canza hoto", sewnRemove: "Cire hoto", sewnFail: "Ba a iya ajiye hoton ba. Gwada ƙarami.",
    noChats: "Babu saƙo tukuna. Kwastomomin da suka yi magana da shagonka za su bayyana a nan.", reply: "Rubuta amsa…", send: "Aika", guest: "Kwastoma baƙo",
    payH: "Inda ArewaWear zai biya ka", bank: "Sunan banki", accName: "Sunan asusu", accNo: "Lambar asusu", cash: "Karɓi kuɗi a hannu lokacin da kwastoma ya karɓi kayan", dep: "Kuɗin farawa dinki (%)", payNote: "Kwastomomi suna biyan ArewaWear. ArewaWear zai biya ka kuɗin dinki a wannan asusu bayan kuɗin sa.",
    save: "Ajiye", saved: "An ajiye",
    qTitle: "Jerin yadin da ke jira da lokaci", qHint: "Kwastomomi suna ganin waɗannan lambobi idan sun zaɓi shagonka. Ka canza su duk lokacin da aikinka ya canja.", clothDays: "Kwanakin dinka wannan yadin", qFail: "Ba a iya ajiyewa ba. Duba intanet ka sake gwadawa.",
    shopName: "Sunan shago", specialty: "Abin da kake dinka (misali Babban riga, Kaftan)", bio: "Game da shagonka", city: "Birni / Jiha", address: "Adireshin wurin dinki", phone: "Lambar waya / WhatsApp",
    days: "Kwanaki don kammala yadi ɗaya", workers: "Masu dinki a lokaci ɗaya", queue: "Yadin da ke jira", prices: "Farashin dinki na kowane iri (₦)", splitNote: "Kuɗin ArewaWear: {fee}. Kai kana karɓa {net}.",
    garments: ["Babban riga", "Kaftan / Senator", "Kayan gargajiya na mata", "Wani dinki na musamman"],
    errName: "Rubuta sunan shago.", errDays: "Kwanaki su kasance 1 zuwa 60.", errTaken: "An riga an yi amfani da wannan sunan shago. Zaɓi wani.", errPrice: "Rubuta farashi na kowane iri.", errBank: "Rubuta sunan banki, sunan asusu da lambar asusu.",
  },
};
type Tab = "orders" | "work" | "chats" | "pay" | "profile";

const money = (n: number) => "₦" + (n || 0).toLocaleString("en-NG");
const digits = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "234" + d.slice(1) : d; };
const fmt = (s: string) => new Date(s).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

// shrink an uploaded photo so it fits in browser storage
function fileToDataUrl(file: File, max = 900, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); // white behind transparent PNGs, not black
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", quality));
      };
      img.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
}

export default function TailorHome() {
  const auth = useAuthUser();
  const store = useStore();
  const { account } = auth;
  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<Tab | null>(null);
  const [toast, setToast] = useState("");
  const t = L[lang];
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2400); };

  useEffect(() => { try { if (localStorage.getItem("arewawear-lang") === "ha") setLang("ha"); } catch {} }, []);
  const pickLang = (l: Lang) => { setLang(l); try { localStorage.setItem("arewawear-lang", l); } catch {} };
  useEffect(() => { if (account?.role === "tailor" && store.shopsReady) store.ensureTailor(account); }, [account?.id, store.shopsReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const shop = account ? store.tailors.find(x => x.ownerId === account.id) : undefined;

  const Shell = ({ children }: { children: React.ReactNode }) => (
    <div className="tw">
      <header className="tw-top">
        <a href="/" className="tw-logo"><Image src="/arewawear-logo.png" alt="ArewaWear" width={120} height={40} priority /></a>
        <div className="tw-top-r">
          <div className="lang-switch" role="group" aria-label="Language">
            <button className={lang === "en" ? "on" : ""} onClick={() => pickLang("en")}>EN</button>
            <button className={lang === "ha" ? "on" : ""} onClick={() => pickLang("ha")}>HA</button>
          </div>
          <a className="tw-link" href="/">{t.main}</a>
          {account && <button className="tw-link" onClick={() => { auth.logout(); }}>{t.signOut}</button>}
        </div>
      </header>
      {children}
    </div>
  );

  if (!auth.ready) return <Shell><AppLoader inline /></Shell>;
  if (!account) return <Shell><div className="tw-msg"><p>{t.needSignIn}</p><a className="primary-btn" href="/">{t.goMain}</a></div></Shell>;
  if (account.role !== "tailor") return <Shell><div className="tw-msg"><p>{t.notTailor}</p><a className="primary-btn" href="/">{t.goMain}</a></div></Shell>;
  if (!shop) return <Shell><AppLoader inline /></Shell>;

  const myJobs = store.jobs.filter(j => j.tailor === shop.name);
  const openCount = myJobs.filter(j => ["new", "cloth received", "cutting", "sewing"].includes(j.status)).length;
  const chatBy = new Set(store.messages.filter(m => m.tailor === shop.name && m.from === "user").map(m => m.by ?? ""));
  const cur: Tab = tab ?? (shop.accepting || myJobs.length ? "orders" : "profile");
  const TABS: { id: Tab; label: string; icon: string; n?: number }[] = [
    { id: "orders", label: t.orders, icon: "📋", n: openCount }, { id: "work", label: t.work, icon: "📸" },
    { id: "chats", label: t.chats, icon: "💬", n: chatBy.size }, { id: "pay", label: t.pay, icon: "💳" }, { id: "profile", label: t.profile, icon: "🧵" },
  ];

  const setupDone = shop.avgDays > 0 && Object.values(shop.prices).every(v => v > 0) && !!(shop.pay?.bankName && shop.pay?.accountNumber || shop.pay?.cashOk);

  return (
    <Shell>
      <main className="tw-main">
        <div className="tw-hero">
          <div className="tailor-avatar">{shop.initials}</div>
          <div><h1>{shop.name}</h1><small>{t.title} · {account.username}</small></div>
          <span className={shop.accepting ? "tw-state on" : "tw-state"}>{shop.accepting ? t.shopOpen : t.closed}</span>
        </div>

        {!shop.accepting && (
          <div className="tw-setup">
            <strong>{t.setupH}</strong>
            <p>{t.setupP}</p>
            <ul><li>{t.chk1}</li><li>{t.chk2}</li><li>{t.chk3}</li></ul>
            <button className="primary-btn" disabled={!setupDone} onClick={() => { store.saveTailorProfile(shop.name, { ...shop, accepting: true }); say(t.saved); }}>{t.openShop}</button>
          </div>
        )}

        <nav className="tw-tabs" aria-label="Shop">
          {TABS.map(x => <button key={x.id} className={cur === x.id ? "on" : ""} onClick={() => setTab(x.id)}><span>{x.icon}</span>{x.label}{x.n ? <b>{x.n}</b> : null}</button>)}
        </nav>

        {cur === "orders" && <><Capacity t={t} shop={shop} store={store} say={say} /><Orders t={t} jobs={myJobs} store={store} say={say} /></>}
        {cur === "work" && <Work t={t} shop={shop} store={store} say={say} />}
        {cur === "chats" && <Chats t={t} shop={shop} store={store} />}
        {cur === "pay" && <Pay t={t} shop={shop} store={store} say={say} />}
        {cur === "profile" && <Profile t={t} shop={shop} store={store} say={say} />}
      </main>
      {toast && <div className="tw-toast">{toast}</div>}
    </Shell>
  );
}

type P = { t: (typeof L)["en"]; store: ReturnType<typeof useStore> };

/** The tailor sets his own queue and timing. Buyers see the new estimate; a refused save is shown, not hidden. */
function Capacity({ t, shop, store, say }: P & { shop: Tailor; say: (m: string) => void }) {
  const [f, setF] = useState({ queueBase: String(shop.queueBase), avgDays: String(shop.avgDays), workers: String(shop.workers) });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const num = (k: "queueBase" | "avgDays" | "workers") => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value.replace(/\D/g, "") });
  const cap = { queueBase: Math.max(0, Math.round(Number(f.queueBase)) || 0), avgDays: Math.round(Number(f.avgDays)), workers: Math.max(1, Math.round(Number(f.workers)) || 1) };
  const daysOk = cap.avgDays >= 1 && cap.avgDays <= 60;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!daysOk) { setErr(t.errDays); return; }
    setBusy(true); setErr("");
    try { await store.saveShopCapacity(shop.ownerId ?? "", cap); say(t.saved); }
    catch { setErr(t.qFail); }
    setBusy(false);
  }
  return (
    <form className="tw-form" onSubmit={save}>
      <h3>{t.qTitle}</h3>
      <p className="au-note">{t.qHint}</p>
      <div className="two three">
        <label>{t.queue}<input inputMode="numeric" value={f.queueBase} onChange={num("queueBase")} /></label>
        <label>{t.days}<input inputMode="numeric" value={f.avgDays} onChange={num("avgDays")} /></label>
        <label>{t.workers}<input inputMode="numeric" value={f.workers} onChange={num("workers")} /></label>
      </div>
      {err && <div className="tw-err">{err}</div>}
      <button className="primary-btn" disabled={busy}>{t.save}</button>
    </form>
  );
}

function Orders({ t, jobs, store, say }: P & { jobs: ReturnType<typeof useStore>["jobs"]; say: (m: string) => void }) {
  const [open, setOpen] = useState("");
  // what ArewaWear keeps from the amount paid through it for one job, and what the tailor receives.
  // Uses the percentage saved with the job, as Payouts does, so a later change in Settings does not move it.
  const feeLine = (j: SewJob) => {
    const rate = typeof j.commissionPct === "number" ? j.commissionPct : commissionRate(store.settings);
    const cut = commissionOn(j.payNow, rate);
    return t.splitNote.replace("{fee}", money(cut)).replace("{net}", money(j.payNow - cut));
  };
  const patch = (id: string, p: Partial<{ status: JobStatus; paid: boolean; sewnPhoto: string; sewnAt: string; sewDays: number; sewDaysAt: string }>) => store.saveJobs(store.jobs.map(j => (j.id === id ? { ...j, ...p } : j)));
  // photo of the finished cloth for one order; the buyer sees it in "My sewn cloth"
  async function pickSewn(id: string, e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try { patch(id, { sewnPhoto: await fileToDataUrl(f, 640, 0.75), sewnAt: new Date().toISOString() }); say(t.saved); }
    catch { say(t.sewnFail); }
  }
  function saveDays(e: React.FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const n = Number(new FormData(e.currentTarget).get("days"));
    if (!Number.isInteger(n) || n < 1 || n > 60) { say(t.errDays); return; }
    patch(id, { sewDays: n, sewDaysAt: new Date().toISOString() }); say(t.saved);
  }
  if (!jobs.length) return <div className="tw-empty">{t.noOrders}</div>;
  return (
    <div className="tw-list">
      {jobs.map(j => (
        <article className="tw-card" key={j.id}>
          <div className="tw-card-h" onClick={() => setOpen(open === j.id ? "" : j.id)}>
            <div><strong>{j.name}</strong><small>{j.id} · {fmt(j.date)}</small></div>
            <div className="r"><strong>{money(j.total)}</strong><span className={"tw-pill " + j.status.replace(" ", "-")}>{j.status}</span></div>
          </div>
          <div className="tw-row"><span>{j.garment}</span><span>{j.delivery === "delivery" ? t.delivery : t.pickup}</span></div>
          {j.payNow > 0 && <p className="tw-note">{feeLine(j)}</p>}
          {open === j.id && (
            <div className="tw-more">
              {j.notes && <p>“{j.notes}”</p>}
              <dl>
                <div><dt>{t.sizes}</dt><dd>{j.tailorMeasures ? t.measureMe : Object.entries(j.measurements).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(" · ") || "—"}</dd></div>
                <div><dt>{t.payNow}</dt><dd>{money(j.payNow)} ({j.payMethod})</dd></div>
                {j.address && <div><dt>{t.delivery}</dt><dd>{j.address}</dd></div>}
              </dl>
            </div>
          )}
          <div className="tw-actions">
            <select value={j.status} onChange={e => patch(j.id, { status: e.target.value as JobStatus })} aria-label={t.status}>{JOB_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select>
            <span className="tw-check">{j.paid ? "✅ " + t.paid : "⏳ " + t.waitPay}</span>
            <a className="tw-btn" target="_blank" rel="noreferrer" href={`tel:+${digits(j.phone)}`}>{t.whatsapp}</a>
          </div>
          {j.status !== "delivered" && j.status !== "cancelled" && (
            <form className="tw-days" key={j.sewDays ?? 0} onSubmit={e => saveDays(e, j.id)}>
              <label>{t.clothDays}<input name="days" type="number" inputMode="numeric" min="1" max="60" defaultValue={j.sewDays ?? ""} /></label>
              <button className="tw-sewn-btn">{t.save}</button>
            </form>
          )}
          <div className="tw-sewn">
            <span className="tw-sewn-hint">{t.sewnHint}</span>
            {j.sewnPhoto && <img src={j.sewnPhoto} alt={j.garment} />}
            <label className="tw-sewn-btn">📷 {j.sewnPhoto ? t.sewnChange : t.sewnAdd}<input type="file" accept="image/*" hidden onChange={e => pickSewn(j.id, e)} /></label>
            {j.sewnPhoto && <button type="button" className="tw-sewn-btn d" onClick={() => patch(j.id, { sewnPhoto: undefined, sewnAt: undefined })}>{t.sewnRemove}</button>}
          </div>
        </article>
      ))}
    </div>
  );
}

function Work({ t, shop, store, say }: P & { shop: Tailor; say: (m: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [kind, setKind] = useState<"work" | "Monogram">("work");
  const mine = store.posts.filter(p => p.tailor === shop.name);
  // Monogram items this shop posted: products in the Monogram category on the main page
  const monos = store.products.filter(p => p.seller === shop.name && p.type === "Monogram");
  // fee split under a Monogram price, shown the same way the seller's product form shows it
  const pct = commissionRate(store.settings);
  const monoNum = Math.round(Number(price) || 0);
  const monoCut = commissionOn(monoNum, pct);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) { const f = e.target.files?.[0]; if (f) { try { setImg(await fileToDataUrl(f)); } catch {} } e.target.value = ""; }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!img) { say(t.needPhoto); return; }
    if (!title.trim()) { say(t.needTitle); return; }
    if (kind === "Monogram") {
      if (!(Number(price) > 0)) { say(t.needPrice); return; }
      const pid = Math.max(0, ...store.products.map(p => p.id)) + 1;
      store.saveProducts([...store.products, { id: pid, name: title.trim(), type: "Monogram", price: Number(price), location: shop.city, seller: shop.name, ownerId: shop.ownerId, image: img, tag: "" }]);
      setImg(""); setTitle(""); setPrice(""); say(t.saved);
      return;
    }
    const id = "P-" + Date.now().toString(36).toUpperCase();
    store.savePosts([{ id, tailor: shop.name, ownerId: shop.ownerId, title: title.trim(), price: Number(price) > 0 ? Number(price) : undefined, image: img, date: new Date().toISOString() }, ...store.posts]);
    setImg(""); setTitle(""); setPrice(""); say(t.saved);
  }
  return (
    <section>
      <form className="tw-form" onSubmit={submit}>
        <h2>{t.workH}</h2><p className="tw-note">{t.workP}</p>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
        <button type="button" className={"tw-photo" + (img ? " has" : "")} onClick={() => fileRef.current?.click()}>{img ? <img src={img} alt="" /> : <span>📷 {t.photo}</span>}</button>
        <label>{t.whatIs}<input value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label>{t.priceOpt}<input inputMode="numeric" value={price} onChange={e => setPrice(e.target.value.replace(/\D/g, ""))} /></label>
        <label>{t.kindLbl}<select value={kind} onChange={e => setKind(e.target.value === "Monogram" ? "Monogram" : "work")}><option value="work">{t.kindWork}</option><option value="Monogram">{t.kindMono}</option></select></label>
        {kind === "Monogram" && monoNum > 0 && <p className="tw-note">{t.splitNote.replace("{fee}", money(monoCut)).replace("{net}", money(monoNum - monoCut))}</p>}
        <button className="primary-btn">{t.post}</button>
      </form>
      {mine.length + monos.length === 0 ? <div className="tw-empty">{t.noWork}</div> : (
        <div className="tw-grid">{monos.map(p => (
          <figure key={"m" + p.id}><img src={p.image} alt={p.name} /><figcaption>{p.name}<b> · {money(p.price)}</b><button onClick={() => store.saveProducts(store.products.filter(x => x.id !== p.id))}>{t.del}</button></figcaption></figure>
        ))}{mine.map(p => (
          <figure key={p.id}><img src={p.image} alt={p.title} /><figcaption>{p.title}{p.price ? <b> · {money(p.price)}</b> : null}<button onClick={() => store.savePosts(store.posts.filter(x => x.id !== p.id))}>{t.del}</button></figcaption></figure>
        ))}</div>
      )}
    </section>
  );
}

function Chats({ t, shop, store }: P & { shop: Tailor }) {
  const msgs = store.messages.filter(m => m.tailor === shop.name);
  const people = Array.from(new Set(msgs.map(m => m.by ?? "")));
  const [sel, setSel] = useState<string | null>(null);
  const [text, setText] = useState("");
  const who = sel ?? people[0];
  if (!people.length) return <div className="tw-empty">{t.noChats}</div>;
  const thread = msgs.filter(m => (m.by ?? "") === who);
  function send(e: React.FormEvent) {
    e.preventDefault(); const v = text.trim(); if (!v || who === undefined) return;
    store.addMessage({ tailor: shop.name, by: who, from: "tailor", text: v }); setText("");
  }
  return (
    <section className="tw-chat">
      <div className="tw-people">{people.map(p => <button key={p || "guest"} className={p === who ? "on" : ""} onClick={() => setSel(p)}>{p || t.guest}</button>)}</div>
      <div className="tw-thread">
        {thread.map(m => <div key={m.id} className={m.from === "tailor" ? "bubble me" : "bubble"}>{m.text}<small>{fmt(m.date)}</small></div>)}
      </div>
      <form className="chat-f" onSubmit={send}><input value={text} onChange={e => setText(e.target.value)} placeholder={t.reply} /><button aria-label={t.send}>➤</button></form>
    </section>
  );
}

function Pay({ t, shop, store, say }: P & { shop: Tailor; say: (m: string) => void }) {
  const [f, setF] = useState<TailorPay>(shop.pay ?? { bankName: "", accountName: "", accountNumber: "", cashOk: true, depositPct: 50 });
  const [err, setErr] = useState("");
  function save(e: React.FormEvent) {
    e.preventDefault();
    const any = f.bankName.trim() || f.accountName.trim() || f.accountNumber.trim();
    if (any && !(f.bankName.trim() && f.accountName.trim() && f.accountNumber.trim())) { setErr(t.errBank); return; }
    store.saveTailorProfile(shop.name, { ...shop, pay: { ...f, bankName: f.bankName.trim(), accountName: f.accountName.trim(), accountNumber: f.accountNumber.replace(/\s/g, ""), depositPct: Math.min(100, Math.max(10, Math.round(f.depositPct) || 50)) } });
    setErr(""); say(t.saved);
  }
  return (
    <form className="tw-form" onSubmit={save}>
      <h2>{t.payH}</h2><p className="tw-note">{t.payNote}</p>
      <label>{t.bank}<input value={f.bankName} onChange={e => setF({ ...f, bankName: e.target.value })} placeholder="e.g. GTBank" /></label>
      <label>{t.accName}<input value={f.accountName} onChange={e => setF({ ...f, accountName: e.target.value })} /></label>
      <label>{t.accNo}<input inputMode="numeric" value={f.accountNumber} onChange={e => setF({ ...f, accountNumber: e.target.value.replace(/[^\d ]/g, "") })} /></label>
      <label className="tw-check"><input type="checkbox" checked={f.cashOk} onChange={e => setF({ ...f, cashOk: e.target.checked })} /> {t.cash}</label>
      <label>{t.dep}<input type="number" min={10} max={100} step={5} value={f.depositPct} onChange={e => setF({ ...f, depositPct: Number(e.target.value) })} /></label>
      {err && <div className="tw-err">{err}</div>}
      <button className="primary-btn">{t.save}</button>
    </form>
  );
}

function Profile({ t, shop, store, say }: P & { shop: Tailor; say: (m: string) => void }) {
  const [f, setF] = useState({ name: shop.name, specialty: shop.specialty, bio: shop.bio ?? "", city: shop.city, address: shop.address, phone: shop.phone, accepting: shop.accepting });
  const [prices, setPrices] = useState<Record<string, string>>(Object.fromEntries(GARMENTS.map(g => [g, String(shop.prices[g] ?? "")])));
  const [err, setErr] = useState("");
  function save(e: React.FormEvent) {
    e.preventDefault();
    const name = f.name.trim();
    if (name.length < 2) { setErr(t.errName); return; }
    if (GARMENTS.some(g => !(Number(prices[g]) > 0))) { setErr(t.errPrice); return; }
    const next: Tailor = {
      ...shop, name, initials: name.slice(0, 2).toUpperCase(), specialty: f.specialty.trim(), bio: f.bio.trim(), city: f.city.trim(), address: f.address.trim(), phone: f.phone.trim(),
      accepting: f.accepting,
      prices: Object.fromEntries(GARMENTS.map(g => [g, Math.round(Number(prices[g]))])),
    };
    if (store.saveTailorProfile(shop.name, next) === "taken") { setErr(t.errTaken); return; }
    setErr(""); say(t.saved);
  }
  const pct = commissionRate(store.settings);
  return (
    <form className="tw-form" onSubmit={save}>
      <label>{t.shopName}<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label>{t.specialty}<input value={f.specialty} onChange={e => setF({ ...f, specialty: e.target.value })} /></label>
      <label>{t.bio}<textarea rows={3} value={f.bio} onChange={e => setF({ ...f, bio: e.target.value })} /></label>
      <div className="two"><label>{t.city}<input value={f.city} onChange={e => setF({ ...f, city: e.target.value })} /></label><label>{t.phone}<input type="tel" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></label></div>
      <label>{t.address}<input value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></label>
      <h3>{t.prices}</h3>
      <div className="two">{GARMENTS.map((g, i) => {
        const p = Math.round(Number(prices[g]) || 0);
        const cut = commissionOn(p, pct);
        return (
          <label key={g}>{t.garments[i]}<input inputMode="numeric" value={prices[g]} onChange={e => setPrices({ ...prices, [g]: e.target.value.replace(/\D/g, "") })} />
            {p > 0 && <small style={{ fontWeight: 600, color: "var(--muted)" }}>{t.splitNote.replace("{fee}", money(cut)).replace("{net}", money(p - cut))}</small>}
          </label>
        );
      })}</div>
      <label className="tw-check"><input type="checkbox" checked={f.accepting} onChange={e => setF({ ...f, accepting: e.target.checked })} /> {t.shopOpen}</label>
      {err && <div className="tw-err">{err}</div>}
      <button className="primary-btn">{t.save}</button>
    </form>
  );
}
