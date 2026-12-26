"use client";

import "../tailor/tailor.css";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ORDER_STATUSES, TYPES, useStore, commissionRate, commissionOn, type OrderStatus, type Product, type SellerStore, type TrackKind, type TrackStep } from "../store";
import { NG_STATES, useAuthUser } from "../auth";
import { capSizes, isClothing, isMonogram, isTextile, lineText, monoOf, numbersOnly } from "../lines";
import { AppLoader } from "../app-loader";

type Lang = "en" | "ha";
const L = {
  en: {
    title: "My Store", main: "Main page", signOut: "Sign out", needSignIn: "Please sign in to open your store.", goMain: "Go to main page", notSeller: "This page is for seller accounts.", loading: "Loading…",
    confirmOrder: "Confirm order", trackTitle: "Tracking", trkLeft: "Left the shop", trkOut: "Out for delivery", trkArrived: "Arrived", trkReachedBtn: "Reached", trkPick: "Type or choose a place", trkNone: "No updates yet.",
    trk: { confirmed: "Order confirmed", left: "Left the shop", reached: "Reached {place}", out: "Out for delivery", arrived: "Arrived", received: "Buyer confirmed delivery" },
    products: "Products", orders: "Orders", chats: "Chats", pay: "Payments", profile: "Store",
    storeOpen: "Your store is open", storeClosed: "Your store is closed (products hidden)",
    addH: "Add a product", editH: "Edit product", addP: "Your product appears on the main page as soon as you save it.", photo: "Choose photo", name: "Product name", price: "Price (₦)", cat: "Category", sizes: "Sizes available", lengths: "Lengths you sell", stock: "Quantity in stock (optional)", desc: "Short description (optional)",
    add: "Add product", update: "Save changes", cancel: "Cancel", edit: "Edit", del: "Delete", soldOut: "Sold out", markSold: "Mark sold out", markBack: "Back in stock", noProducts: "You have not added any product yet.",
    needPhoto: "Choose a photo first.", needName: "Write the product name.", needPrice: "Enter a price.", needSize: "Choose at least one size.",
    monoHint: "Buyers add their initials and choose embroidery or stamp in their bag, so enter the price of one piece.",
    capSize: "Cap size (numbers only, e.g. 56 or 56, 57)", needCapSize: "Enter the cap size as a number, e.g. 56 or 56, 57.", pricePerYard: "Price per yard (₦)", yardHint: "Buyers choose how many yards they want, so your price is per yard and no sizes are needed.", quickP: "Caps and accessories only need a photo, the product name, a price and a size. The description is optional.", monoOffer: "Offer monogram (initials embroidered or stamped)", monoFee: "Monogram fee (₦, 0 = free)", monoWays: "Monogram done by", needWay: "Choose embroidery, stamp or both for the monogram.", perYard: "per yard", yard: "yard", yards: "yards", monoInit: "Initials", monoEmb: "Embroidery", monoStamp: "Stamp",
    dlv: "Delivery", pkp: "Pickup", cashPay: "Cash", transferPay: "Bank transfer",
    noOrders: "No orders yet. Orders for your products appear here when buyers order from the bag.", buyer: "Buyer", status: "Status", whatsapp: "Call", yourTotal: "Your items", size: "Size", guest: "Guest buyer",
    noChats: "No messages yet. Buyers who chat with your store will appear here.", reply: "Write a reply…", send: "Send",
    payH: "Where ArewaWear pays you", bank: "Bank name", accName: "Account name", accNo: "Account number", cod: "Accept cash on delivery / pickup", pickup: "Buyers can pick up from my address", deliv: "I can deliver", fee: "Delivery fee (₦)", payNote: "Buyers pay ArewaWear. ArewaWear pays your sales to these details after its fee.", splitNote: "ArewaWear fee ({pct}%): {fee}. You receive {net}{unit}.",
    save: "Save", saved: "Saved", storeName: "Store name", about: "About your store", city: "City / State", address: "Store address", phone: "Phone / WhatsApp number", openChk: "My store is open (products visible to buyers)",
    errStore: "Enter your store name.", errTaken: "That name is already used. Choose another.", errBank: "Enter bank name, account name and account number.",
    cats: { "Men's wear": "Men's wear", "Textiles": "Textiles", "Women's wear": "Women's wear", "Readymate": "Readymate", "Caps & accessories": "Caps & accessories" } as Record<string, string>,
  },
  ha: {
    title: "Shagona", main: "Babban shafi", signOut: "Fita", needSignIn: "Shiga don buɗe shagonka.", goMain: "Je babban shafi", notSeller: "Wannan shafi na asusun mai sayarwa ne.", loading: "Ana lodi…",
    confirmOrder: "Tabbatar da oda", trackTitle: "Bin diddigi", trkLeft: "Ya bar shago", trkOut: "Yana kan hanyar kawowa", trkArrived: "Ya isa", trkReachedBtn: "Ya isa", trkPick: "Rubuta ko zaɓi wuri", trkNone: "Babu sabon bayani tukuna.",
    trk: { confirmed: "An tabbatar da oda", left: "Ya bar shago", reached: "Ya isa {place}", out: "Yana kan hanyar kawowa", arrived: "Ya isa", received: "Mai saye ya tabbatar da karɓa" },
    products: "Kaya", orders: "Oda", chats: "Hira", pay: "Biyan kuɗi", profile: "Shago",
    storeOpen: "Shagonka a buɗe yake", storeClosed: "Shagonka a rufe yake (ba a ganin kayan)",
    addH: "Ƙara kaya", editH: "Gyara kaya", addP: "Kayanka zai bayyana a babban shafi da zarar ka ajiye.", photo: "Zaɓi hoto", name: "Sunan kaya", price: "Farashi (₦)", cat: "Rukuni", sizes: "Girman da ake da shi", lengths: "Tsawon yadin da kake sayarwa", stock: "Adadin da ke hannu (ba dole ba)", desc: "Ɗan bayani (ba dole ba)",
    add: "Ƙara kaya", update: "Ajiye gyara", cancel: "Soke", edit: "Gyara", del: "Share", soldOut: "An sayar duka", markSold: "Alama: an sayar duka", markBack: "An sake samu", noProducts: "Ba ka ƙara kaya ba tukuna.",
    needPhoto: "Zaɓi hoto tukuna.", needName: "Rubuta sunan kaya.", needPrice: "Rubuta farashi.", needSize: "Zaɓi aƙalla girma ɗaya.",
    monoHint: "Masu saye suna ƙara harafinsu, su zaɓi zane ko tambari a jaka, don haka rubuta farashin yanki ɗaya.",
    capSize: "Girman hula (lambobi kawai, misali 56 ko 56, 57)", needCapSize: "Rubuta girman hula da lamba, misali 56 ko 56, 57.", pricePerYard: "Farashin kowace yadi (₦)", yardHint: "Masu saye suna zaɓar adadin yadi da suke so, don haka farashinka kowace yadi ne, ba a buƙatar girma.", quickP: "Huluna da kayan ado suna buƙatar hoto, sunan kaya, farashi da girma kawai. Bayani ba dole ba ne.", monoOffer: "Ina yin monogram (harafin suna da dinki ko tambari)", monoFee: "Kuɗin monogram (₦, 0 = kyauta)", monoWays: "Hanyar monogram", needWay: "Zaɓi dinkin zare, tambari ko duka biyu don monogram.", perYard: "a kowace yadi", yard: "yadi", yards: "yadi", monoInit: "Harafi", monoEmb: "Dinkin zare", monoStamp: "Tambari",
    dlv: "Kai gida", pkp: "Ɗauka", cashPay: "Kuɗi a hannu", transferPay: "Tura ta banki",
    noOrders: "Babu oda tukuna. Odar kayanka za ta bayyana a nan idan masu saye sun yi oda.", buyer: "Mai saye", status: "Matsayi", whatsapp: "Call", yourTotal: "Kayanka", size: "Girma", guest: "Baƙon mai saye",
    noChats: "Babu saƙo tukuna. Masu saye da suka yi magana da shagonka za su bayyana a nan.", reply: "Rubuta amsa…", send: "Aika",
    payH: "Inda ArewaWear zai biya ka", bank: "Sunan banki", accName: "Sunan asusu", accNo: "Lambar asusu", cod: "Karɓi kuɗi a hannu lokacin kai kaya / ɗauka", pickup: "Masu saye na iya zuwa su ɗauka a adireshina", deliv: "Zan iya kai kaya", fee: "Kuɗin kai kaya (₦)", payNote: "Masu saye suna biyan ArewaWear. ArewaWear zai biya ka kuɗin kayanka a wannan asusu bayan kuɗin sa.", splitNote: "Kuɗin ArewaWear ({pct}%): {fee}. Kai kana karɓa {net}{unit}.",
    save: "Ajiye", saved: "An ajiye", storeName: "Sunan shago", about: "Game da shagonka", city: "Birni / Jiha", address: "Adireshin shago", phone: "Lambar waya / WhatsApp", openChk: "Shagona a buɗe yake (masu saye na ganin kayan)",
    errStore: "Rubuta sunan shago.", errTaken: "An riga an yi amfani da wannan suna. Zaɓi wani.", errBank: "Rubuta sunan banki, sunan asusu da lambar asusu.",
    cats: { "Men's wear": "Kayan maza", "Textiles": "Yadudduka", "Women's wear": "Kayan mata", "Readymate": "Kayan shirye", "Caps & accessories": "Huluna da ƙarin kaya" } as Record<string, string>,
  },
};
type Tab = "products" | "orders" | "chats" | "pay" | "profile";
const SIZES = ["S", "M", "L", "XL", "XXL"];
// Textiles are priced per yard, so they have no size list: the buyer enters how many yards.
const optsFor = (type: string) => (isTextile(type) || isMonogram(type) ? [] : SIZES);
const money = (n: number) => "₦" + (n || 0).toLocaleString("en-NG");
const digits = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "234" + d.slice(1) : d; };
const fmt = (s: string) => new Date(s).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

function fileToDataUrl(file: File, max = 900): Promise<string> {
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
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
}

export default function SellerHome() {
  const auth = useAuthUser();
  const store = useStore();
  const { account } = auth;
  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<Tab>("products");
  const [toast, setToast] = useState("");
  const t = L[lang];
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2400); };

  useEffect(() => { try { if (localStorage.getItem("arewawear-lang") === "ha") setLang("ha"); } catch {} }, []);
  const pickLang = (l: Lang) => { setLang(l); try { localStorage.setItem("arewawear-lang", l); } catch {} };
  useEffect(() => { if (account?.role === "seller" && store.shopsReady) store.ensureStore(account); }, [account?.id, store.shopsReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const me = account ? store.stores.find(x => x.ownerId === account.id) : undefined;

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
  if (account.role !== "seller") return <Shell><div className="tw-msg"><p>{t.notSeller}</p><a className="primary-btn" href="/">{t.goMain}</a></div></Shell>;
  if (!me) return <Shell><AppLoader inline /></Shell>;

  const myOrders = store.orders.filter(o => o.items.some(i => i.seller === me.name));
  const newOrders = myOrders.filter(o => o.status === "new").length;
  const chatBy = new Set(store.messages.filter(m => m.tailor === me.name && m.from === "user").map(m => m.by ?? ""));
  const TABS: { id: Tab; label: string; icon: string; n?: number }[] = [
    { id: "products", label: t.products, icon: "🛍️" }, { id: "orders", label: t.orders, icon: "📦", n: newOrders },
    { id: "chats", label: t.chats, icon: "💬", n: chatBy.size }, { id: "pay", label: t.pay, icon: "💳" }, { id: "profile", label: t.profile, icon: "🏬" },
  ];

  return (
    <Shell>
      <main className="tw-main">
        <div className="tw-hero">
          <div className="tailor-avatar">{me.name.slice(0, 2).toUpperCase()}</div>
          <div><h1>{me.name}</h1><small>{t.title} · {account.username}</small></div>
          <span className={me.open ? "tw-state on" : "tw-state"}>{me.open ? t.storeOpen : t.storeClosed}</span>
        </div>
        <nav className="tw-tabs" aria-label="Store">
          {TABS.map(x => <button key={x.id} className={tab === x.id ? "on" : ""} onClick={() => setTab(x.id)}><span>{x.icon}</span>{x.label}{x.n ? <b>{x.n}</b> : null}</button>)}
        </nav>
        {tab === "products" && <Products t={t} me={me} store={store} say={say} />}
        {tab === "orders" && <Orders t={t} me={me} orders={myOrders} store={store} />}
        {tab === "chats" && <Chats t={t} me={me} store={store} />}
        {tab === "pay" && <Pay t={t} me={me} store={store} say={say} />}
        {tab === "profile" && <Profile t={t} me={me} store={store} say={say} />}
      </main>
      {toast && <div className="tw-toast">{toast}</div>}
    </Shell>
  );
}

type P = { t: (typeof L)["en"]; me: SellerStore; store: ReturnType<typeof useStore> };

function Products({ t, me, store, say }: P & { say: (m: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const empty = { name: "", price: "", type: TYPES[0], stock: "", desc: "", sizes: [...SIZES] as string[], sizeText: "", mono: true, monoFee: "", monoWays: ["embroidery", "stamp"] as string[] };
  const [f, setF] = useState(empty);
  const [img, setImg] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const mine = store.products.filter(p => p.ownerId === me.ownerId);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) { const x = e.target.files?.[0]; if (x) { try { setImg(await fileToDataUrl(x)); } catch {} } e.target.value = ""; }
  const reset = () => { setF(empty); setImg(""); setEditId(null); setErr(""); };
  function startEdit(p: Product) {
    setEditId(p.id); setImg(p.image); setErr("");
    const cfg = monoOf(p.type, p.monogram);
    setF({ name: p.name, price: String(p.price), type: p.type, stock: p.stock != null ? String(p.stock) : "", desc: p.desc ?? "", sizes: p.sizes ?? [...optsFor(p.type)], sizeText: (p.sizes ?? []).filter(s => /^\d+$/.test(s)).join(", "), mono: cfg !== undefined, monoFee: p.monogram ? String(p.monogram.fee) : "", monoWays: cfg?.ways ?? ["embroidery", "stamp"] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!img) { setErr(t.needPhoto); return; }
    if (f.name.trim().length < 2) { setErr(t.needName); return; }
    if (!(Number(f.price) > 0)) { setErr(t.needPrice); return; }
    const capNums = capSizes(f.sizeText);
    if (cap && !capNums.length) { setErr(t.needCapSize); return; }
    if (!isTextile(f.type) && !isMonogram(f.type) && !cap && !f.sizes.length) { setErr(t.needSize); return; }
    if (f.mono && !isTextile(f.type) && !f.monoWays.length) { setErr(t.needWay); return; }
    const stock = f.stock === "" ? undefined : Math.max(0, Number(f.stock));
    // monogram: the seller's fee and methods when on, null when off, nothing for Textiles and for Monogram items (the item is the monogram)
    const monogram = isTextile(f.type) || isMonogram(f.type) ? undefined : f.mono ? { fee: Math.round(Number(f.monoFee) || 0), ways: f.monoWays } : null;
    const sizes = cap ? capNums : optsFor(f.type).filter(s => f.sizes.includes(s));
    const base = { name: f.name.trim(), price: Math.round(Number(f.price)), type: f.type, image: img, stock, desc: f.desc.trim() || undefined, sizes, monogram };
    if (editId != null) {
      store.saveProducts(store.products.map(p => (p.id === editId ? { ...p, ...base, soldOut: stock === 0 ? true : p.soldOut } : p)));
    } else {
      const np: Product = { ...base, id: Date.now(), location: me.city || "Nigeria", seller: me.name, tag: "New arrival", ownerId: me.ownerId, soldOut: stock === 0 || undefined };
      store.saveProducts([np, ...store.products]);
    }
    reset(); say(t.saved);
  }
  // Caps & accessories get a quick form when adding (no stock field); Textiles are priced per yard
  const tex = isTextile(f.type);
  const mon = isMonogram(f.type);
  const cap = f.type === "Caps & accessories";
  const quick = f.type === "Caps & accessories" && editId == null;
  // fee preview under the price: ArewaWear's percentage of one price, and what the seller receives from it
  const pct = commissionRate(store.settings);
  const priceNum = Math.round(Number(f.price) || 0);
  const cut = commissionOn(priceNum, pct);
  const monoNum = Math.round(Number(f.monoFee) || 0);
  const monoCut = commissionOn(monoNum, pct);
  const patch =(id: number, p: Partial<Product>) => store.saveProducts(store.products.map(x => (x.id === id ? { ...x, ...p } : x)));
  const togSize = (s: string) => setF({ ...f, sizes: f.sizes.includes(s) ? f.sizes.filter(x => x !== s) : [...f.sizes, s] });
  return (
    <section>
      <form className="tw-form" onSubmit={submit}>
        <h2>{editId != null ? t.editH : t.addH}</h2><p className="tw-note">{t.addP}</p>
        {quick && <p className="tw-note">{t.quickP}</p>}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
        <button type="button" className={"tw-photo" + (img ? " has" : "")} onClick={() => fileRef.current?.click()}>{img ? <img src={img} alt="" /> : <span>📷 {t.photo}</span>}</button>
        <label>{t.name}<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
        <div className="two">
          <label>{tex ? t.pricePerYard : t.price}<input inputMode="numeric" value={f.price} onChange={e => setF({ ...f, price: e.target.value.replace(/\D/g, "") })} /></label>
          <label>{t.cat}<select value={f.type} onChange={e => setF({ ...f, type: e.target.value, sizes: [...optsFor(e.target.value)], mono: editId == null ? isClothing(e.target.value) : f.mono })}>{TYPES.map(x => <option key={x} value={x}>{t.cats[x] ?? x}</option>)}</select></label>
        </div>
        {priceNum > 0 && <p className="tw-note">{t.splitNote.replace("{pct}", String(pct)).replace("{fee}", money(cut)).replace("{net}", money(priceNum - cut)).replace("{unit}", tex ? " " + t.perYard : "")}</p>}
        {tex
          ? <p className="tw-note">{t.yardHint}</p>
          : mon
            ? <p className="tw-note">{t.monoHint}</p>
            : cap
              ? <label>{t.capSize}<input inputMode="numeric" value={f.sizeText} onChange={e => setF({ ...f, sizeText: numbersOnly(e.target.value) })} /></label>
            : <div><div className="tw-lbl">{t.sizes}</div><div className="tw-sizes">{optsFor(f.type).map(s => <button type="button" key={s} className={f.sizes.includes(s) ? "on" : ""} onClick={() => togSize(s)}>{s}</button>)}</div></div>}
        {!quick && <label>{t.stock}<input inputMode="numeric" value={f.stock} onChange={e => setF({ ...f, stock: e.target.value.replace(/\D/g, "") })} /></label>}
        {!tex && !mon && <div className="mono-set">
          <label className="mono-check"><input type="checkbox" checked={f.mono} onChange={e => setF({ ...f, mono: e.target.checked })} />{t.monoOffer}</label>
          {f.mono && <>
            <label>{t.monoFee}<input inputMode="numeric" value={f.monoFee} onChange={e => setF({ ...f, monoFee: e.target.value.replace(/\D/g, "") })} /></label>
            {monoNum > 0 && <p className="tw-note">{t.splitNote.replace("{pct}", String(pct)).replace("{fee}", money(monoCut)).replace("{net}", money(monoNum - monoCut)).replace("{unit}", "")}</p>}
            <div><div className="tw-lbl">{t.monoWays}</div><div className="tw-sizes">{(["embroidery", "stamp"] as const).map(w => <button type="button" key={w} className={f.monoWays.includes(w) ? "on" : ""} onClick={() => setF({ ...f, monoWays: f.monoWays.includes(w) ? f.monoWays.filter(x => x !== w) : [...f.monoWays, w] })}>{w === "stamp" ? t.monoStamp : t.monoEmb}</button>)}</div></div>
          </>}
        </div>}
        <label>{t.desc}<textarea rows={2} value={f.desc} onChange={e => setF({ ...f, desc: e.target.value })} /></label>
        {err && <div className="tw-err">{err}</div>}
        <div className="tw-actions"><button className="primary-btn">{editId != null ? t.update : t.add}</button>{editId != null && <button type="button" className="outline-btn" onClick={reset}>{t.cancel}</button>}</div>
      </form>
      {mine.length === 0 ? <div className="tw-empty" style={{ marginTop: 14 }}>{t.noProducts}</div> : (
        <div className="tw-grid">{mine.map(p => (
          <figure key={p.id} className={p.soldOut ? "sold" : ""}>
            <img src={p.image} alt={p.name} />
            <figcaption>
              <span>{p.name}<b> · {money(p.price)}{isTextile(p.type) ? ` ${t.perYard}` : ""}</b></span>
              {p.soldOut && <em className="tw-sold">{t.soldOut}</em>}
              {p.stock != null && <small>{t.stock.split(" (")[0]}: {p.stock}</small>}
              <div className="tw-mini">
                <button onClick={() => startEdit(p)}>{t.edit}</button>
                <button onClick={() => patch(p.id, { soldOut: !p.soldOut })}>{p.soldOut ? t.markBack : t.markSold}</button>
                <button className="d" onClick={() => store.saveProducts(store.products.filter(x => x.id !== p.id))}>{t.del}</button>
              </div>
            </figcaption>
          </figure>
        ))}</div>
      )}
    </section>
  );
}

const trackLabel = (t: P["t"], s: TrackStep) => (s.kind === "reached" ? t.trk.reached.replace("{place}", s.place ?? "") : t.trk[s.kind]);

function Orders({ t, me, orders, store }: P & { orders: ReturnType<typeof useStore>["orders"] }) {
  const [where, setWhere] = useState<Record<string, string>>({});
  if (!orders.length) return <div className="tw-empty">{t.noOrders}</div>;
  const patch = (id: string, status: OrderStatus) => store.saveOrders(store.orders.map(o => (o.id === id ? { ...o, status } : o)));
  // adds a timestamped tracking step the buyer can see; delivered orders stay delivered
  const addStep = (id: string, kind: TrackKind, status: OrderStatus, place?: string) =>
    store.saveOrders(store.orders.map(o => (o.id === id
      ? { ...o, status: o.status === "delivered" ? o.status : status, track: [...(o.track ?? []), { at: new Date().toISOString(), kind, ...(place ? { place } : {}) }] }
      : o)));
  return (
    <div className="tw-list">
      <datalist id="ng-states">{NG_STATES.map(s => <option key={s} value={s} />)}</datalist>
      {orders.map(o => {
        const items = o.items.filter(i => i.seller === me.name);
        const sum = items.reduce((n, i) => n + i.price * i.qty, 0);
        const onTheWay = o.status !== "new" && o.status !== "cancelled";
        return (
          <article className="tw-card" key={o.id}>
            <div className="tw-card-h">
              <div><strong>{o.by || t.guest}</strong><small>{o.id} · {fmt(o.date)}</small></div>
              <div className="r"><strong>{money(sum)}</strong><span className={"tw-pill " + o.status}>{o.status}</span></div>
            </div>
            <div className="tw-more">
              <dl>{items.map((i, k) => <div key={k}><dt>{i.name} · {lineText(i, { size: t.size, yard: t.yard, yards: t.yards, initials: t.monoInit, embroidery: t.monoEmb, stamp: t.monoStamp })}</dt><dd>{i.qty} × {money(i.price)}</dd></div>)}<div><dt>{o.delivery === "delivery" ? t.dlv : t.pkp} · {o.payMethod === "cash" ? t.cashPay : t.transferPay}</dt><dd>{o.buyerPhone ?? ""}</dd></div></dl>
              {o.buyerAddress && <p style={{ margin: "8px 0 0", fontStyle: "normal" }}>📍 {o.buyerAddress}</p>}
            </div>
            {o.status === "new" && <button className="primary-btn full" onClick={() => addStep(o.id, "confirmed", "confirmed")}>{t.confirmOrder}</button>}
            {onTheWay && (
              <div className="tw-track">
                <h4>{t.trackTitle}</h4>
                <ol>
                  {(o.track ?? []).map((s, k) => <li key={k}><small>{fmt(s.at)}</small> {trackLabel(t, s)}</li>)}
                  {!(o.track ?? []).length && <li className="tw-muted">{t.trkNone}</li>}
                </ol>
                <div className="tw-track-btns">
                  <button className="tw-btn" onClick={() => addStep(o.id, "left", "shipped")}>{t.trkLeft}</button>
                  <button className="tw-btn" onClick={() => addStep(o.id, "out", "shipped")}>{t.trkOut}</button>
                  <button className="tw-btn" onClick={() => addStep(o.id, "arrived", "delivered")}>{t.trkArrived}</button>
                </div>
                <div className="tw-place">
                  <input list="ng-states" placeholder={t.trkPick} value={where[o.id] ?? ""} onChange={e => setWhere({ ...where, [o.id]: e.target.value })} />
                  <button className="tw-btn" disabled={!(where[o.id] ?? "").trim()} onClick={() => { addStep(o.id, "reached", "shipped", where[o.id].trim()); setWhere({ ...where, [o.id]: "" }); }}>{t.trkReachedBtn}</button>
                </div>
              </div>
            )}
            <div className="tw-actions">
              <select value={o.status} onChange={e => patch(o.id, e.target.value as OrderStatus)} aria-label={t.status}>{ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select>
              {o.buyerPhone && <a className="tw-btn" target="_blank" rel="noreferrer" href={`tel:+${digits(o.buyerPhone)}`}>{t.whatsapp}</a>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Chats({ t, me, store }: P) {
  const msgs = store.messages.filter(m => m.tailor === me.name);
  const people = Array.from(new Set(msgs.map(m => m.by ?? "")));
  const [sel, setSel] = useState<string | null>(null);
  const [text, setText] = useState("");
  const who = sel ?? people[0];
  if (!people.length) return <div className="tw-empty">{t.noChats}</div>;
  const thread = msgs.filter(m => (m.by ?? "") === who);
  function send(e: React.FormEvent) {
    e.preventDefault(); const v = text.trim(); if (!v || who === undefined) return;
    store.addMessage({ tailor: me.name, by: who, from: "tailor", text: v }); setText("");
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

function Pay({ t, me, store, say }: P & { say: (m: string) => void }) {
  const [f, setF] = useState({ bankName: me.bankName, accountName: me.accountName, accountNumber: me.accountNumber, codOk: me.codOk, pickupOk: me.pickupOk, deliveryOk: me.deliveryOk, deliveryFee: String(me.deliveryFee) });
  const [err, setErr] = useState("");
  function save(e: React.FormEvent) {
    e.preventDefault();
    const any = f.bankName.trim() || f.accountName.trim() || f.accountNumber.trim();
    if (any && !(f.bankName.trim() && f.accountName.trim() && f.accountNumber.trim())) { setErr(t.errBank); return; }
    store.saveStoreProfile(me.name, { ...me, bankName: f.bankName.trim(), accountName: f.accountName.trim(), accountNumber: f.accountNumber.replace(/\s/g, ""), codOk: f.codOk, pickupOk: f.pickupOk, deliveryOk: f.deliveryOk, deliveryFee: Math.max(0, Number(f.deliveryFee) || 0) });
    setErr(""); say(t.saved);
  }
  return (
    <form className="tw-form" onSubmit={save}>
      <h2>{t.payH}</h2><p className="tw-note">{t.payNote}</p>
      <label>{t.bank}<input value={f.bankName} onChange={e => setF({ ...f, bankName: e.target.value })} placeholder="e.g. GTBank" /></label>
      <label>{t.accName}<input value={f.accountName} onChange={e => setF({ ...f, accountName: e.target.value })} /></label>
      <label>{t.accNo}<input inputMode="numeric" value={f.accountNumber} onChange={e => setF({ ...f, accountNumber: e.target.value.replace(/[^\d ]/g, "") })} /></label>
      <label className="tw-check"><input type="checkbox" checked={f.codOk} onChange={e => setF({ ...f, codOk: e.target.checked })} /> {t.cod}</label>
      <label className="tw-check"><input type="checkbox" checked={f.pickupOk} onChange={e => setF({ ...f, pickupOk: e.target.checked })} /> {t.pickup}</label>
      <label className="tw-check"><input type="checkbox" checked={f.deliveryOk} onChange={e => setF({ ...f, deliveryOk: e.target.checked })} /> {t.deliv}</label>
      {f.deliveryOk && <label>{t.fee}<input inputMode="numeric" value={f.deliveryFee} onChange={e => setF({ ...f, deliveryFee: e.target.value.replace(/\D/g, "") })} /></label>}
      {err && <div className="tw-err">{err}</div>}
      <button className="primary-btn">{t.save}</button>
    </form>
  );
}

function Profile({ t, me, store, say }: P & { say: (m: string) => void }) {
  const [f, setF] = useState({ name: me.name, desc: me.desc, city: me.city, address: me.address, phone: me.phone, open: me.open });
  const [err, setErr] = useState("");
  function save(e: React.FormEvent) {
    e.preventDefault();
    const name = f.name.trim();
    if (name.length < 2) { setErr(t.errStore); return; }
    if (store.saveStoreProfile(me.name, { ...me, name, desc: f.desc.trim(), city: f.city.trim(), address: f.address.trim(), phone: f.phone.trim(), open: f.open }) === "taken") { setErr(t.errTaken); return; }
    setErr(""); say(t.saved);
  }
  return (
    <form className="tw-form" onSubmit={save}>
      <label>{t.storeName}<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label>{t.about}<textarea rows={3} value={f.desc} onChange={e => setF({ ...f, desc: e.target.value })} /></label>
      <div className="two"><label>{t.city}<input value={f.city} onChange={e => setF({ ...f, city: e.target.value })} /></label><label>{t.phone}<input type="tel" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></label></div>
      <label>{t.address}<input value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></label>
      <label className="tw-check"><input type="checkbox" checked={f.open} onChange={e => setF({ ...f, open: e.target.checked })} /> {t.openChk}</label>
      {err && <div className="tw-err">{err}</div>}
      <button className="primary-btn">{t.save}</button>
    </form>
  );
}
