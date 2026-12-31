"use client";

import Image from "next/image";
import OrderStatus from "./order-status";
import { useEffect, useState } from "react";
import {
  Search, ShoppingBag, MapPin, Star, ArrowRight, ArrowUpRight, Scissors, ShieldCheck, Menu, X,
  SlidersHorizontal, Heart, CheckCircle2, Sparkles, Shirt, Crown, Truck, Plus, Minus, Trash2, MessageCircle, User, Store, Layers, Phone, Package, Type, Mail,
} from "lucide-react";
import { dict, type Lang } from "./i18n";
import { px, payOf, useStore, normTailor, tailorQueue, tailorRating, commissionRate, commissionOn, JOB_STATUSES, SUPPORT_NAME, SUPPORT_EMAIL, type JobStatus, type Order, type Product, type Tailor, type TrackStep } from "./store";
import { TailorPage, ChatSheet, SewWizard } from "./tailor-page";
import { useAuthUser, fullAddress, takeRecoveryToken, type Role } from "./auth";
import { AuthSheet, ResetSheet, type AuthMode } from "./auth-sheet";
import { go } from "./nav";
import { CheckoutSheet, type CheckoutStep } from "./checkout";
import { AppLoader } from "./app-loader";

import { addLine, changeLine, cleanInitials, dropLine, isMonogram, isTextile, itemLine, lineText, monoOf, setLineMono, unitPrice, yardsOf, type CartLine } from "./lines";

const categories = ["All", "Men's wear", "Textiles", "Women's wear", "Readymate", "Caps & accessories", "Monogram"] as const;

const categoryCards = [
  { key: "Men's wear", icon: Shirt },
  { key: "Textiles", icon: Layers },
  { key: "Women's wear", icon: Sparkles },
  { key: "Readymate", icon: Package },
  { key: "Caps & accessories", icon: Crown },
  { key: "Monogram", icon: Type },
] as const;

export default function Home() {
  const [lang, setLang] = useState<Lang>("en");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [modal, setModal] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState<number[]>([]);
  const emptyForm = { name: "", phone: "", location: "", garment: "", details: "", tailor: "", chest: "", waist: "", shoulder: "", sleeve: "", length: "" };
  const [form, setForm] = useState(emptyForm);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [ord, setOrd] = useState({ name: "", phone: "", address: "", delivery: "pickup" as "pickup" | "delivery", pay: "transfer" as "transfer" | "cash" });
  const [ordErr, setOrdErr] = useState("");
  const [viewing, setViewing] = useState<Product | null>(null);
  const [size, setSize] = useState("M");
  const [yards, setYards] = useState("1");   // Textiles: how many yards the buyer wants
  const [viewTailor, setViewTailor] = useState<Tailor | null>(null);
  const [chatTailor, setChatTailor] = useState<Tailor | null>(null);
  const [sewTailor, setSewTailor] = useState<Tailor | null>(null);
  const [sort, setSort] = useState(0);
  const [onlySaved, setOnlySaved] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersTab, setOrdersTab] = useState<"orders" | "sewing">("orders");
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  // checkout after an order is placed: payment, sew question, find a tailor or delivery confirmation
  const [checkout, setCheckout] = useState<{ order: Order; step: CheckoutStep } | null>(null);
  const auth = useAuthUser();
  const account = auth.account;
  useEffect(() => { if (account) setOrd(o => ({ ...o, name: o.name || account.username, phone: o.phone || account.phone, address: o.address || fullAddress(account) })); }, [account]);
  const [authOpen, setAuthOpen] = useState<{ mode: AuthMode; role?: Role; forgot?: boolean } | null>(null);
  const openAuth = (mode: AuthMode = "signin", role?: Role, forgot?: boolean) => { setMobileMenu(false); setAuthOpen({ mode, role, forgot }); };
  // a password-reset link from email opens the site with its token in the address; read once, then cleared from the address bar
  const [recovery, setRecovery] = useState<{ token: string } | { expired: true } | null>(null);
  useEffect(() => { const r = takeRecoveryToken(); if (r) setRecovery(r); }, []);
  // fill the custom-tailoring form from the signed-in account
  useEffect(() => { if (account) setForm(f => ({ ...f, name: f.name || account.username, phone: f.phone || account.phone, location: f.location || [account.city, account.state].filter(Boolean).join(", ") || account.address })); }, [account]);

  const t = dict[lang];
  const store = useStore();
  const { products: allProducts, tailors, settings, addOrder, addRequest } = store;
  const closedOwners = new Set(store.stores.filter(x => !x.open).map(x => x.ownerId));
  const products = allProducts.filter(x => !x.hidden && !(x.ownerId && closedOwners.has(x.ownerId)));
  // buyers only reach the shop by phone call; everything else happens in the app
  const supportPhone = settings.whatsapp.replace(/\D/g, "");
  const [contactOpen, setContactOpen] = useState(false);   // the call button's menu
  const [supportOpen, setSupportOpen] = useState(false);   // the footer's Support sheet
  // live chat goes to ArewaWear Support; signed-out people sign in first, so every message has a buyer name to answer
  const openLiveChat = () => { if (!account) { openAuth("signin"); return; } setChatTailor(normTailor({ name: SUPPORT_NAME, city: "", phone: supportPhone, initials: "AW" })); };
  // tailor cards name the clothes by group: men's (Kayan maza) and women's (Kayan mata)
  const groupLabel = (s?: string) => (s ?? "").replace(/babban riga/gi, "Kayan maza").replace(/women['’]s traditional( wear)?/gi, "Kayan mata");
  const trackLabel = (s: TrackStep) => (s.kind === "reached" ? t.trk.reached.replace("{place}", s.place ?? "") : t.trk[s.kind]);
  const phoneKey = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "234" + d.slice(1) : d; };
  const sellerPhone = (p: Product) => (store.stores.find(x => x.name === p.seller)?.phone ?? "").replace(/\D/g, "");
  const myOrders = account
    ? store.orders.filter(o => o.uid ? o.uid === account.id : (!!o.buyerPhone && phoneKey(o.buyerPhone) === phoneKey(account.phone)))
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];
  // sewing jobs placed by this buyer: matched by account id when the job has one, otherwise by phone (device mode)
  const mySewing = account
    ? store.jobs.filter(j => j.uid ? j.uid === account.id : (!!j.phone && phoneKey(j.phone) === phoneKey(account.phone)))
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];
  // finished cloth photos the tailor added to this buyer's jobs: shown apart from the orders list
  const mySewn = mySewing.filter(j => !!j.sewnPhoto && j.status !== "cancelled");
  const openedOrder = openOrder ? myOrders.find(o => o.id === openOrder) : undefined;
  // buyer confirms they received the order; recorded as a tracking step the seller can also see
  const confirmDelivery = (id: string) => store.saveOrders(store.orders.map(o => (o.id === id
    ? { ...o, track: [...(o.track ?? []), { at: new Date().toISOString(), kind: "received" as const }] }
    : o)));

  // remember the visitor's language
  useEffect(() => {
    try {
      const s = localStorage.getItem("arewawear-lang");
      if (s === "en" || s === "ha") setLang(s);
      const c = localStorage.getItem("arewawear-cart"); if (c) setLines(JSON.parse(c));
      const v = localStorage.getItem("arewawear-saved"); if (v) setSaved(JSON.parse(v));
    } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem("arewawear-cart", JSON.stringify(lines)); } catch {} }, [lines]);
  useEffect(() => { try { localStorage.setItem("arewawear-saved", JSON.stringify(saved)); } catch {} }, [saved]);
  useEffect(() => {
    document.documentElement.lang = lang === "ha" ? "ha" : "en";
    try { localStorage.setItem("arewawear-lang", lang); } catch {}
  }, [lang]);

  // computed on every render: the product list can change after the first paint (cloud data arrives later)
  const filtered = (() => {
    const f = products.filter(p => (category === "All" || p.type === category) && (!onlySaved || saved.includes(p.id)) && (p.name + " " + p.seller + " " + p.location).toLowerCase().includes(query.toLowerCase()));
    if (sort === 1) f.sort((a, b) => a.price - b.price);
    if (sort === 2) f.sort((a, b) => b.price - a.price);
    return f;
  })();

  // idx is the line's place in the cart, so edits hit the right line even when two lines look alike.
  // mc is the monogram this product offers now; a line's initials and method count only while it does.
  // unit is one piece (or one yard) with the monogram fee when initials are set.
  const cartItems = lines
    .map((l, idx) => {
      const p = allProducts.find(x => x.id === l.id);
      const mc = p ? monoOf(p.type, p.monogram) : undefined;
      const mono = mc && l.mono ? l.mono : undefined;
      const way = mc && mono ? (mc.ways.includes(l.way ?? "") ? l.way : mc.ways[0]) : undefined;
      return { ...l, idx, p: p!, mc, mono, way, unit: unitPrice(p?.price ?? 0, mc?.fee ?? 0, mono) };
    })
    .filter(l => l.p);
  const subtotal = cartItems.reduce((n, l) => n + l.unit * l.qty, 0);
  // the count is the bag's lines that are still on sale, so the number matches what the bag shows
  const cartCount = cartItems.reduce((n, l) => n + l.qty, 0);
  // the open product: Textiles are bought by the yard; monograms are chosen later, in the cart
  const vTex = viewing ? isTextile(viewing.type) : false;
  // Textiles and Monogram items are not picked by size
  const vNoSize = viewing ? isTextile(viewing.type) || isMonogram(viewing.type) : false;
  const yn = yardsOf(yards) ?? 0;

  // qty is pieces, or yards for Textiles
  function addToCart(p: Product, sz: string, openBag = true, qty = 1) {
    setLines(ls => addLine(ls, { id: p.id, size: sz, qty }));
    setNotice(fill(t.nAdded, p.name));
    setViewing(null);
    setCartOpen(openBag);
  }
  function openProduct(p: Product) {
    setViewing(p);
    setSize(p.sizes?.length && !p.sizes.includes("M") ? p.sizes[0] : "M");
    setYards("1");
  }
  const changeQty = (idx: number, d: number) => setLines(ls => changeLine(ls, idx, d));
  const removeLine = (idx: number) => setLines(ls => dropLine(ls, idx));
  const toggleSave = (id: number) => setSaved(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));

  function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (ord.name.trim().length < 2) { setOrdErr(t.ordNeedName); return; }
    if (ord.phone.replace(/\D/g, "").length < 8) { setOrdErr(t.ordNeedPhone); return; }
    if (ord.delivery === "delivery" && ord.address.trim().length < 5) { setOrdErr(t.ordNeedAddr); return; }
    if (cartItems.some(l => isMonogram(l.p.type) && !l.mono)) { setOrdErr(t.ordNeedMono); return; }
    setOrdErr("");
    const fee = ord.delivery === "delivery" ? settings.deliveryFee : 0;
    const total = subtotal + fee;
    const pct = commissionRate(settings);
    const created = addOrder({ items: cartItems.map(l => ({ name: l.p.name, size: l.size, qty: l.qty, price: l.unit, seller: l.p.seller, pid: l.p.id, ...(isTextile(l.p.type) ? { yard: true } : {}), ...(l.mono ? { mono: l.mono, way: l.way } : {}) })), total, by: ord.name.trim(), buyerPhone: ord.phone.trim(), buyerAddress: ord.delivery === "delivery" ? ord.address.trim() : t.ordPickup, delivery: ord.delivery, payMethod: ord.pay, fee, commissionPct: pct, commission: commissionOn(subtotal, pct) });
    setLines([]);
    setOrd({ ...ord, address: "" });
    setCartOpen(false);
    setCheckout({ order: created, step: "pay" });
  }

  const money = (n: number) => "₦" + n.toLocaleString("en-NG");
  const lw = { size: t.size, yard: t.yard, yards: t.yards, initials: t.monoInit, embroidery: t.monoEmb, stamp: t.monoStamp };
  const fill = (s: string, name: string) => s.replace("{name}", name);

  function submitRequest(e: React.FormEvent) {
    e.preventDefault();
    addRequest({ name: form.name, phone: form.phone, location: form.location, garment: form.garment, tailor: form.tailor, measurements: [form.chest, form.waist, form.shoulder, form.sleeve, form.length].some(Boolean) ? `${t.mChest}: ${form.chest}, ${t.mWaist}: ${form.waist}, ${t.mShoulder}: ${form.shoulder}, ${t.mSleeve}: ${form.sleeve}, ${t.mLength}: ${form.length}` : "", details: form.details });
    setNotice(t.nRequest);
    setModal(false);
    setForm(emptyForm);
  }

  function goShop(cat?: string) {
    if (cat) setCategory(cat);
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
  }

  const Logo = ({ className = "" }: { className?: string }) => (
    <a className={"brand " + className} href="#" aria-label="ArewaWear home">
      <Image src="/arewawear-logo.png" alt="ArewaWear — Shop the North. Your way." width={1340} height={833} priority />
    </a>
  );

  const benefitIcons = [ShieldCheck, Scissors, MapPin, CheckCircle2];

  // until the live data is in (or 12 seconds have passed), show only the loader
  if (store.cloud.loading) return <AppLoader />;

  return (
    <main>
      <div className="topline"><Truck size={14} /> {(lang === "ha" ? settings.announcementHa : settings.announcementEn) || t.topline}</div>

      <header className="header">
        <Logo />
        <div className="header-actions">
          <div className="lang-switch" role="group" aria-label="Language">
            <button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>EN</button>
            <button className={lang === "ha" ? "on" : ""} onClick={() => setLang("ha")}>HA</button>
          </div>
          <button className="icon-btn cart" aria-label="Shopping bag" onClick={() => setCartOpen(true)}><ShoppingBag size={20} /><span>{cartCount}</span></button>
          <button className="icon-btn acct-btn" aria-label={account ? t.auProfile : t.auSignIn} onClick={() => openAuth(account ? "profile" : "signin")}><User size={20} />{account && <i className="acct-dot" />}</button>
          {account
            ? <button className="login-btn me" onClick={() => openAuth("profile")} aria-label={t.auProfile}><User size={16} /> {account.username}</button>
            : <button className="login-btn" onClick={() => openAuth("signin")}>{t.signIn}</button>}
          <button className="menu-btn" onClick={() => setMobileMenu(true)} aria-label="Open menu"><Menu size={20} /></button>
        </div>
      </header>

      {/* HAMBURGER DRAWER */}
      <div className={mobileMenu ? "drawer-backdrop show" : "drawer-backdrop"} onClick={() => setMobileMenu(false)} />
      <aside className={mobileMenu ? "drawer open" : "drawer"} aria-hidden={!mobileMenu}>
        <div className="drawer-head">
          <Logo />
          <button className="menu-btn" onClick={() => setMobileMenu(false)} aria-label="Close menu"><X size={20} /></button>
        </div>

        <div className="drawer-group">
          {account?.role === "seller" && <button className="drawer-link acct" onClick={() => { setMobileMenu(false); go("/seller/"); }}><Store size={18} /> {t.auOpenStore} <ArrowRight size={15} /></button>}
          {account?.role === "tailor" && <button className="drawer-link acct" onClick={() => { setMobileMenu(false); go("/tailor/"); }}><Scissors size={18} /> {t.auOpenShop} <ArrowRight size={15} /></button>}
          <button className="drawer-link acct" onClick={() => openAuth(account ? "profile" : "signup")}><User size={18} /> {account ? t.auHi.replace("{name}", account.username) : t.auCreate + " / " + t.auSignIn} <ArrowRight size={15} /></button>
          {account && <button className="drawer-link acct" onClick={() => { setMobileMenu(false); setOpenOrder(null); setOrdersTab("orders"); setOrdersOpen(true); }}><Package size={18} /> {t.myOrders} <ArrowRight size={15} /></button>}
          {account && <button className="drawer-link acct" onClick={() => { setMobileMenu(false); setOpenOrder(null); setOrdersTab("sewing"); setOrdersOpen(true); }}><Scissors size={18} /> {t.mySewing} <ArrowRight size={15} /></button>}
        </div>

        <div className="drawer-group">
          <div className="drawer-title"><Shirt size={15} /> {t.clothing}</div>
          {categoryCards.map(c => (
            <button key={c.key} className="drawer-link" onClick={() => { setMobileMenu(false); goShop(c.key); }}>
              <c.icon size={18} /> {t.cats[c.key]} <ArrowRight size={15} />
            </button>
          ))}
          <button className="drawer-link" onClick={() => { setMobileMenu(false); setModal(true); }}>
            <Scissors size={18} /> {t.customTailoring} <ArrowRight size={15} />
          </button>
        </div>

        <div className="drawer-group">
          <div className="drawer-title"><ShoppingBag size={15} /> {t.shop}</div>
          <a className="drawer-link" href="#shop" onClick={() => { setCategory("All"); setQuery(""); setMobileMenu(false); }}><ShoppingBag size={18} /> {t.allProducts} <ArrowRight size={15} /></a>
          <a className="drawer-link" href="#tailors" onClick={() => setMobileMenu(false)}><MapPin size={18} /> {t.findTailor} <ArrowRight size={15} /></a>
          <a className="drawer-link" href="#how" onClick={() => setMobileMenu(false)}><CheckCircle2 size={18} /> {t.how} <ArrowRight size={15} /></a>
          <a className="drawer-link" href="#sell" onClick={() => setMobileMenu(false)}><ShieldCheck size={18} /> {t.becomeSeller} <ArrowRight size={15} /></a>
        </div>

        <div className="lang-switch lang-drawer" role="group" aria-label="Language">
          <button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>English</button>
          <button className={lang === "ha" ? "on" : ""} onClick={() => setLang("ha")}>Hausa</button>
        </div>

        {!account && <button className="primary-btn full" onClick={() => openAuth("signin")}>{t.signIn}</button>}
      </aside>

      {/* HERO */}
      <section className="hero">
        <div className="hero-bg" aria-hidden="true" />
        <div className="hero-copy">
          <div className="eyebrow"><span /> {t.heroEyebrow}</div>
          <h1 className="hero-title" key={lang} aria-label={t.h1Label}>
            <span className="line" aria-hidden="true">
              {t.h1[0].map((w, i) => <span className="word" key={w} style={{ animationDelay: `${0.15 + i * 0.15}s` }}>{w}</span>)}
            </span>
            <span className="line" aria-hidden="true">
              <em className="shine">
                {t.h1[1].map((w, i) => <span className="word" key={w} style={{ animationDelay: `${0.5 + i * 0.15}s` }}>{w}</span>)}
              </em>
              <svg className="underline" viewBox="0 0 300 14" preserveAspectRatio="none"><path d="M3 9 C 70 2, 140 2, 297 8" /></svg>
            </span>
          </h1>
          <p>{t.heroP}</p>

          <form className="hero-search" onSubmit={e => { e.preventDefault(); goShop(); }}>
            <Search size={19} />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder={t.heroSearchPh} aria-label={t.search} />
            <button type="submit" className="primary-btn">{t.search}</button>
          </form>

          <div className="hero-actions">
            <button className="text-btn" onClick={() => setModal(true)}><span className="text-btn-icon"><Scissors size={15} /></span> {t.orderCustom}</button>
            <div className="hero-trust">
              <div className="avatars"><b>MK</b><b>ZA</b><b>AT</b></div>
              <span><strong>{t.trust1}</strong><br />{t.trust2}</span>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-photo">
            <img src={px(32810664, 1200)} alt="Man in traditional Hausa attire, Katsina" />
          </div>
          <div className="floating-note">
            <span className="note-icon"><Scissors size={18} /></span>
            <span><strong>{t.madeToMeasure}</strong><small>{t.yourFit}</small></span>
          </div>
          <div className="floating-rating">
            <Star size={16} fill="currentColor" /> <strong>4.9</strong> <small>{t.topRated}</small>
          </div>
          <div className="photo-caption">THE AREWA EDIT <span>01 / 04</span></div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="benefits">
        {t.benefits.map(([title, sub], i) => {
          const Icon = benefitIcons[i];
          return <div key={title}><span className="b-icon"><Icon /></span><span><strong>{title}</strong><small>{sub}</small></span></div>;
        })}
      </section>

      {/* CATEGORIES */}
      <section className="section cat-section">
        <div className="cat-grid">
          {categoryCards.map(c => (
            <button key={c.key} className="cat-card" onClick={() => goShop(c.key)}>
              <span className="cat-icon"><c.icon size={22} /></span>
              <span className="cat-text"><strong>{t.cats[c.key]}</strong><small>{t.catNotes[c.key]}</small></span>
              <ArrowUpRight size={20} className="cat-arrow" />
            </button>
          ))}
        </div>
      </section>

      {/* SHOP */}
      <section className="section shop-section" id="shop">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span /> {t.marketEyebrow}</div>
            <h2>{t.marketH2[0]} <em>{t.marketH2[1]}</em></h2>
            <p>{t.marketP}</p>
          </div>
          <a href="#shop" className="under-link" onClick={() => { setCategory("All"); setQuery(""); }}>{t.exploreAll} <ArrowRight size={16} /></a>
        </div>

        <div className="toolbar">
          <div className="searchbox"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t.searchPh} /></div>
          <div className="filters"><SlidersHorizontal size={17} />{categories.map(c => <button key={c} className={category === c ? "filter active" : "filter"} onClick={() => setCategory(c)}>{t.cats[c]}</button>)}
            <button className={onlySaved ? "filter active" : "filter"} onClick={() => setOnlySaved(!onlySaved)}><Heart size={12} fill={onlySaved ? "currentColor" : "none"} /> {t.savedChip} ({saved.length})</button>
          </div>
        </div>
        <div className="sortbar"><label>{t.sortBy} <select value={sort} onChange={e => setSort(Number(e.target.value))}>{t.sortOpts.map((o, i) => <option key={o} value={i}>{o}</option>)}</select></label></div>

        <div className="product-grid">
          {filtered.map(p => (
            <article className="product-card" key={p.id}>
              <div className="product-image" onClick={() => { openProduct(p); }} style={{ cursor: "pointer" }}>
                <img src={p.image} alt={p.name} />
                <span className="product-tag">{p.soldOut ? t.tpSoldOut : (t.tags[p.tag as keyof typeof t.tags] ?? p.tag)}</span>
                <button className={saved.includes(p.id) ? "save-btn saved" : "save-btn"} aria-label="Save item" onClick={e => { e.stopPropagation(); toggleSave(p.id); }}>
                  <Heart size={17} fill={saved.includes(p.id) ? "currentColor" : "none"} />
                </button>
              </div>
              <div className="product-info">
                <div className="product-meta"><span>{t.cats[p.type as keyof typeof t.cats]}</span><span><MapPin size={12} /> {p.location}</span></div>
                <h3 onClick={() => { openProduct(p); }} style={{ cursor: "pointer" }}>{p.name}</h3>
                <div className="seller-line">{t.by} {p.seller}</div>
                <div className="product-bottom">
                  <strong>{money(p.price)}{isTextile(p.type) ? ` ${t.perYard}` : ""}</strong>
                  <button onClick={() => { openProduct(p); }}>{t.addBag} <span>+</span></button>
                </div>
              </div>
            </article>
          ))}
        </div>
        {filtered.length === 0 && <div className="empty">{onlySaved && saved.length === 0 ? t.savedEmpty : t.empty}</div>}
      </section>

      {/* TAILORS */}
      <section className="tailor-section" id="tailors">
        <div className="tailor-inner">
          <div className="section-heading">
            <div>
              <div className="eyebrow"><span /> {t.tailorsEyebrow}</div>
              <h2>{t.tailorsH2[0]} <em>{t.tailorsH2[1]}</em></h2>
              <p>{t.tailorsP}</p>
            </div>
            <a href="#tailors" className="under-link">{t.viewAllTailors} <ArrowRight size={16} /></a>
          </div>
          <div className="tailor-grid">
            {tailors.map(tl => (
              <article className="tailor-card" key={tl.name}>
                <div className="tailor-top">
                  <div className="tailor-avatar">{tl.initials}</div>
                  <span className={tl.accepting ? "verified" : "verified busy"}><ShieldCheck size={14} /> {tl.accepting ? t.tpAccepting : t.tpBusy}</span>
                </div>
                <h3>{tl.name}</h3>
                <div className="tailor-location"><MapPin size={14} />{tl.city}</div>
                <div className="tailor-specialty">{groupLabel(tl.specialty)}</div>
                <div className="tailor-stats">
                  {tailorRating(tl, store.reviews).avg > 0 ? <span><Star size={14} fill="currentColor" /> {tailorRating(tl, store.reviews).avg.toFixed(1)} <small>({tailorRating(tl, store.reviews).count || tl.jobs})</small></span> : <span>{t.tpNew}</span>}
                  <span>{tailorQueue(tl, store.jobs)} {t.tpClothes} · {tl.avgDays} {t.tpDays}</span>
                </div>
                <button className="outline-btn" onClick={() => setViewTailor(tl)}>{t.viewProfile} <ArrowRight size={15} /></button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* LATEST WORK FROM TAILORS: posts the tailors publish in their dashboard */}
      {store.posts.length > 0 && (
        <section className="tailor-section" id="work">
          <div className="tailor-inner">
            <div className="section-heading">
              <div>
                <div className="eyebrow"><span /> {t.workEyebrow}</div>
                <h2>{t.workH2[0]} <em>{t.workH2[1]}</em></h2>
                <p>{t.workP}</p>
              </div>
            </div>
            <div className="work-grid">
              {store.posts.slice(0, 8).map(p => {
                const owner = tailors.find(x => x.name === p.tailor);
                return (
                  <article className="work-card" key={p.id}>
                    <button type="button" className="work-photo" onClick={() => { if (owner) setViewTailor(owner); }} aria-label={p.title}><img src={p.image} alt={p.title} loading="lazy" /></button>
                    <div className="work-info">
                      <strong>{p.title}</strong>
                      {p.price ? <b>{money(p.price)}</b> : null}
                      <small>{p.tailor}</small>
                    </div>
                    {owner && <button className="outline-btn full" onClick={() => setViewTailor(owner)}>{t.viewProfile} <ArrowRight size={15} /></button>}
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* CUSTOM BANNER */}
      <section className="custom-banner">
        <div className="banner-copy">
          <div className="eyebrow light"><span /> {t.bannerEyebrow}</div>
          <h2>{t.bannerH2[0]} <em>{t.bannerH2[1]}</em></h2>
          <p>{t.bannerP}</p>
          <button className="lime-btn" onClick={() => setModal(true)}>{t.bannerBtn} <ArrowRight size={16} /></button>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="thread-circle"><Scissors size={46} strokeWidth={1.5} /></div>
          <span>{t.bannerArt[0]}<br />{t.bannerArt[1]}</span>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-section" id="how">
        <div className="eyebrow"><span /> {t.howEyebrow}</div>
        <h2>{t.howH2[0]} <em>{t.howH2[1]}</em></h2>
        <div className="steps">
          {t.steps.map(([h, p], i) => <div key={h}><b>0{i + 1}</b><h3>{h}</h3><p>{p}</p></div>)}
        </div>
      </section>

      {/* SELLER CTA */}
      <section className="seller-cta" id="sell">
        <div>
          <div className="eyebrow"><span /> {t.sellerEyebrow}</div>
          <h2>{t.sellerH2[0]} <em>{t.sellerH2[1]}</em></h2>
          <p>{t.sellerP}</p>
        </div>
        <button className="primary-btn" onClick={() => account?.role === "seller" ? go("/seller/") : openAuth(account ? "profile" : "signup", "seller")}>{account?.role === "seller" ? t.auOpenStore : t.startSelling} <ArrowRight size={17} /></button>
      </section>

      {/* FOOTER */}
      <footer>
        <div className="footer-top">
          <Logo className="footer-brand" />
          <p>{t.footerLine}</p>
          <div className="footer-contact">
            <p><Phone size={14} /> {t.supportLine} <a href={`tel:+${supportPhone}`}>+{supportPhone}</a></p>
            <p><Mail size={14} /> {t.emailLine} <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
            <p><MessageCircle size={14} /> <button className="footer-link-btn" onClick={() => setSupportOpen(true)}>{t.supportFooter}</button></p>
          </div>
          <div className="footer-links">
            <a href="#shop">{t.shop.charAt(0) + t.shop.slice(1).toLowerCase()}</a><a href="#tailors">{t.findTailor}</a><a href="#how">{t.how}</a><a href="#sell">{t.becomeSeller}</a><a href="/privacy/">{t.footPrivacy}</a><a href="/delete-account/">{t.footDelete}</a>
          </div>
        </div>
        <div className="footer-bottom">{t.footerCopy} · {t.photos} <a className="admin-link" href="/admin/">Admin</a></div>
      </footer>

      {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}

      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(false)}>
          <form className="request-modal" onClick={e => e.stopPropagation()} onSubmit={submitRequest}>
            <button type="button" className="modal-close" onClick={() => setModal(false)} aria-label="Close"><X /></button>
            <div className="eyebrow"><span /> {t.mEyebrow}</div>
            <h2>{t.mH2}</h2>
            <p>{t.mP}</p>
            <label>{t.mName}<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder={t.mNamePh} /></label>
            <label>{t.mPhone}<input required value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+234..." /></label>
            <label>{t.mLoc}<input required value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder={t.mLocPh} /></label>
            <label>{t.mGarment}
              <select required value={form.garment} onChange={e => setForm({ ...form, garment: e.target.value })}>
                <option value="">{t.mOpts[0]}</option>
                {t.mOpts.slice(1).map(o => <option key={o}>{o}</option>)}
              </select>
            </label>
            <label>{t.mTailor}
              <select value={form.tailor} onChange={e => setForm({ ...form, tailor: e.target.value })}>
                <option value="">—</option>
                {tailors.map(x => <option key={x.name}>{x.name}</option>)}
              </select>
            </label>
            <fieldset className="measure">
              <legend>{t.mMeasure}</legend>
              {(["chest", "waist", "shoulder", "sleeve", "length"] as const).map(k => (
                <label key={k}>{t[("m" + k[0].toUpperCase() + k.slice(1)) as "mChest"]}<input inputMode="decimal" value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} placeholder="0" /></label>
              ))}
            </fieldset>
            <label>{t.mDetails}<textarea value={form.details} onChange={e => setForm({ ...form, details: e.target.value })} placeholder={t.mDetailsPh} /></label>
            <button className="primary-btn full" type="submit">{t.mSubmit} <ArrowRight size={16} /></button>
          </form>
        </div>
      )}

      {/* CART DRAWER */}
      <div className={cartOpen ? "drawer-backdrop show" : "drawer-backdrop"} onClick={() => setCartOpen(false)} />
      <aside className={cartOpen ? "drawer cart-drawer open" : "drawer cart-drawer"} aria-hidden={!cartOpen}>
        <div className="drawer-head">
          <h3 className="cart-title"><ShoppingBag size={20} /> {t.cartTitle} ({cartCount})</h3>
          <button className="menu-btn" onClick={() => setCartOpen(false)} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="cart-list">
          {cartItems.length === 0 && <div className="empty">{t.cartEmpty}</div>}
          {cartItems.map(l => (
            <div className="cart-line" key={l.idx}>
              <img src={l.p.image} alt={l.p.name} />
              <div className="cart-info">
                <strong>{l.p.name}</strong>
                <small>{lineText({ size: l.size, qty: l.qty, yard: isTextile(l.p.type) }, lw)} · {l.p.seller}</small>
                {l.mc && <div className="cart-mono">
                  <div className="pm-label">{t.monoTitle}{l.mc.fee > 0 ? ` (+${money(l.mc.fee)})` : ""}</div>
                  <input className="mono-input" value={l.mono ?? ""} maxLength={3} placeholder={t.monoPh} aria-label={t.monoTitle}
                    onChange={e => setLines(ls => setLineMono(ls, l.idx, cleanInitials(e.target.value), l.way))} />
                  {l.mono && l.mc.ways.length > 1 && <div className="size-row">{l.mc.ways.map(w => <button key={w} className={l.way === w ? "size on" : "size"} onClick={() => setLines(ls => setLineMono(ls, l.idx, l.mono ?? "", w))}>{w === "stamp" ? t.monoStamp : t.monoEmb}</button>)}</div>}
                </div>}
                <div className="qty">
                  <button onClick={() => changeQty(l.idx, -1)} aria-label="-"><Minus size={14} /></button>
                  <span>{l.qty}</span>
                  <button onClick={() => changeQty(l.idx, 1)} aria-label="+"><Plus size={14} /></button>
                </div>
              </div>
              <div className="cart-right">
                <strong>{money(l.unit * l.qty)}</strong>
                <button className="rm" onClick={() => removeLine(l.idx)} aria-label={t.remove}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
        {cartItems.length > 0 && (
          <div className="cart-foot">
            <div className="subtotal"><span>{t.subtotal}</span><strong>{money(subtotal)}</strong></div>
            <form className="order-form" onSubmit={placeOrder}>
              <h4>{t.ordH}</h4>
              <input value={ord.name} onChange={e => setOrd({ ...ord, name: e.target.value })} placeholder={t.ordName} />
              <input type="tel" inputMode="tel" value={ord.phone} onChange={e => setOrd({ ...ord, phone: e.target.value })} placeholder={t.ordPhone} />
              <div className="order-opts">
                <label><input type="radio" name="dl" checked={ord.delivery === "pickup"} onChange={() => setOrd({ ...ord, delivery: "pickup" })} /> {t.ordPickup}</label>
                <label><input type="radio" name="dl" checked={ord.delivery === "delivery"} onChange={() => setOrd({ ...ord, delivery: "delivery" })} /> {t.ordDeliver}</label>
              </div>
              {ord.delivery === "delivery" && <>
                <textarea rows={2} value={ord.address} onChange={e => setOrd({ ...ord, address: e.target.value })} placeholder={t.ordAddr} />
                <small className="order-fee">{t.ordFee} {money(settings.deliveryFee)}</small>
              </>}
              <div className="order-opts">
                <label><input type="radio" name="pm" checked={ord.pay === "transfer"} onChange={() => setOrd({ ...ord, pay: "transfer" })} /> {t.ordTransfer}</label>
                <label><input type="radio" name="pm" checked={ord.pay === "cash"} onChange={() => setOrd({ ...ord, pay: "cash" })} /> {t.ordCash}</label>
              </div>
              {ordErr && <div className="order-err">{ordErr}</div>}
              <div className="subtotal"><span>{t.ordTotal}</span><strong>{money(subtotal + (ord.delivery === "delivery" ? settings.deliveryFee : 0))}</strong></div>
              <button className="primary-btn full" type="submit">{t.ordPlace}</button>
            </form>
            <button className="text-btn center" onClick={() => setCartOpen(false)}>{t.continueShop}</button>
          </div>
        )}
      </aside>

      {/* PRODUCT DETAIL */}
      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="request-modal product-modal" onClick={e => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setViewing(null)} aria-label="Close"><X /></button>
            <div className="pm-scroll">
              <div className="pm-image"><img src={viewing.image} alt={viewing.name} /><span className="product-tag">{t.tags[viewing.tag as keyof typeof t.tags] ?? viewing.tag}</span></div>
              <div className="pm-info">
                <div className="product-meta"><span>{t.cats[viewing.type as keyof typeof t.cats]}</span><span><MapPin size={12} /> {viewing.location}</span></div>
                <h2>{viewing.name}</h2>
                <div className="seller-line">{t.by} {viewing.seller}</div>
                <div className="pm-price">{money(viewing.price)}{vTex ? ` ${t.perYard}` : ""}</div>
                <p className="pm-desc">{viewing.desc || t.itemDesc.replace("{seller}", viewing.seller).replace("{location}", viewing.location)}</p>
                {vTex ? <>
                  <div className="pm-label">{t.yardsQ}</div>
                  <div className="qty">
                    <button onClick={() => setYards(String(Math.max(1, yn - 1)))} aria-label="-"><Minus size={14} /></button>
                    <input inputMode="numeric" value={yards} onChange={e => setYards(e.target.value.replace(/\D/g, "").slice(0, 3))} aria-label={t.yardsQ} />
                    <button onClick={() => setYards(String(yn + 1))} aria-label="+"><Plus size={14} /></button>
                  </div>
                  {yn > 0 && <div className="seller-line">{yn} {yn === 1 ? t.yard : t.yards} = {money(viewing.price * yn)}</div>}
                </> : isMonogram(viewing.type) ? <p className="seller-line">{t.monoHint}</p> : <>
                  <div className="pm-label">{t.chooseSize}</div>
                  <div className="size-row">{(viewing.sizes ?? t.sizes).map(s => <button key={s} className={size === s ? "size on" : "size"} onClick={() => setSize(s)}>{s}</button>)}</div>
                </>}
                {viewing.soldOut
                  ? <button className="primary-btn full" disabled style={{ opacity: .5 }}>{t.tpSoldOut}</button>
                  : <>
                    <button className="primary-btn full" disabled={vTex && !yn} onClick={() => addToCart(viewing, vNoSize ? "" : size, true, vTex ? yn : 1)}>{t.buyNow} <ShoppingBag size={16} /></button>
                    <button className="outline-btn full" disabled={vTex && !yn} onClick={() => addToCart(viewing, vNoSize ? "" : size, false, vTex ? yn : 1)}>{t.addBag}</button>
                  </>}
                {viewing.ownerId && <button className="outline-btn full" onClick={() => { const v = viewing; setViewing(null); setChatTailor(normTailor({ name: v.seller, city: v.location, phone: store.stores.find(x => x.name === v.seller)?.phone ?? "", initials: v.seller.slice(0, 2).toUpperCase() })); }}><MessageCircle size={17} /> {t.pmChatSeller}</button>}
                {sellerPhone(viewing) && <a className="outline-btn full" href={`tel:+${sellerPhone(viewing)}`}><Phone size={17} /> {t.callSeller}</a>}
                <button className={saved.includes(viewing.id) ? "text-btn center saved-txt" : "text-btn center"} onClick={() => toggleSave(viewing.id)}><Heart size={15} fill={saved.includes(viewing.id) ? "currentColor" : "none"} /> {t.savedChip}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAILOR PAGE, CHAT, SEWING ORDER */}
      {viewTailor && !sewTailor && <TailorPage t={t} account={account} tailor={viewTailor} store={store} onClose={() => setViewTailor(null)} onChat={() => setChatTailor(viewTailor)} onSew={() => setSewTailor(viewTailor)} />}
      {sewTailor && <SewWizard t={t} account={account} tailor={sewTailor} store={store} onBack={() => setSewTailor(null)} onClose={() => { setSewTailor(null); setViewTailor(null); }} onChat={() => setChatTailor(sewTailor)} />}
      {recovery && <ResetSheet t={t} token={"token" in recovery ? recovery.token : null} onDone={() => { setRecovery(null); openAuth("signin"); }} onNewLink={() => { setRecovery(null); openAuth("signin", undefined, true); }} onClose={() => setRecovery(null)} />}
      {authOpen && <AuthSheet t={t} auth={auth} mode={authOpen.mode} presetRole={authOpen.role} startForgot={authOpen.forgot} settings={settings} supportPhone={supportPhone} payDetails={auth.account ? payOf(auth.account, store.stores, store.tailors) : null} onSavePay={async pay => { const me = auth.account; if (!me) return "signin"; return me.role === "buyer" ? auth.savePay(me, pay) : store.savePayFor(me, pay); }} onClose={() => setAuthOpen(null)} onOpenShop={r => { setAuthOpen(null); go(r === "seller" ? "/seller/" : "/tailor/"); }} />}
      {chatTailor && <ChatSheet t={t} account={account} tailor={chatTailor} store={store} onClose={() => setChatTailor(null)} />}
      {supportOpen && (
        <div className="modal-backdrop" onClick={() => setSupportOpen(false)}>
          <div className="request-modal" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSupportOpen(false)} aria-label="Close"><X size={20} /></button>
            <h2>{t.supportTitle}</h2>
            <p>{t.supportText}</p>
            <button className="primary-btn full" onClick={() => { setSupportOpen(false); openLiveChat(); }}><MessageCircle size={17} /> {t.liveChat}</button>
            <h3 className="support-h">{t.guidesTitle}</h3>
            {t.pfFaqItems.map(([q, a]) => <div className="pf-faq" key={q}><strong>{q}</strong><p>{a}</p></div>)}
          </div>
        </div>
      )}

      {/* SUPPORT CALL BUTTON */}
      {contactOpen && <div className="contact-scrim" onClick={() => setContactOpen(false)} />}
      {contactOpen && (
        <div className="contact-pop">
          <a href={`mailto:${SUPPORT_EMAIL}`} onClick={() => setContactOpen(false)}><Mail size={18} /> {t.emailUs}</a>
          <a href={`tel:+${supportPhone}`} onClick={() => setContactOpen(false)}><Phone size={18} /> {t.callUs}</a>
          <button onClick={() => { setContactOpen(false); openLiveChat(); }}><MessageCircle size={18} /> {t.liveChat}</button>
        </div>
      )}
      <button className="wa-float" onClick={() => setContactOpen(o => !o)} aria-label={t.contactUs} aria-expanded={contactOpen}><Phone size={24} /></button>

      {/* MY ORDERS */}
      {ordersOpen && account && (
        <div className="modal-backdrop" onClick={() => setOrdersOpen(false)}>
          <div className="request-modal" onClick={e => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setOrdersOpen(false)} aria-label="Close"><X /></button>
            {openedOrder ? (
              <OrderStatus
                order={openedOrder}
                L={{ back: t.osBack, title: t.osTitle, invoice: t.osInvoice, placed: t.osPlaced, delivered: t.osDelivered, notYet: t.osNotYet, tracking: t.osTracking, confirm: t.osConfirm, confirmed: t.osConfirmed, waitConfirm: t.osWait, step: trackLabel }}
                money={money}
                onBack={() => setOpenOrder(null)}
                onConfirm={() => confirmDelivery(openedOrder.id)}
              />
            ) : (
              <>
                {ordersTab === "sewing" && mySewn.length > 0 && <>
                  <div className="eyebrow"><span /> {t.mySewnCloth}</div>
                  <div className="sewn-grid">
                    {mySewn.map(j => (
                      <figure key={j.id} className="sewn-card">
                        <img src={j.sewnPhoto} alt={j.garment} />
                        <figcaption><strong>{j.garment}</strong><small>{j.tailor} · {new Date(j.sewnAt ?? j.date).toLocaleDateString("en-NG")}</small></figcaption>
                      </figure>
                    ))}
                  </div>
                </>}
                {ordersTab === "orders" && <>
                <div className="eyebrow"><span /> {t.myOrders}</div>
                {myOrders.length === 0 && <p>{t.noMyOrders}</p>}
                {myOrders.map(o => (
                  <div key={o.id} className="my-order">
                    <div className="mo-head"><strong>{new Date(o.date).toLocaleDateString("en-NG")}</strong><span className={"mo-status " + o.status}>{t.orderStatus[o.status]}</span></div>
                    {o.items.map((it, i) => <small key={i}>{itemLine(it.name, it, lw)}</small>)}
                    <div className="mo-total">{t.ordTotal} {money(o.total)}</div>
                    {o.status === "new" && !o.paid && o.payMethod !== "cash" && <button type="button" className="outline-btn full" onClick={() => { setOrdersOpen(false); setCheckout({ order: o, step: "pay" }); }}>{t.coPayNow}</button>}
                    <button type="button" className="outline-btn full" onClick={() => setOpenOrder(o.id)}>{t.osView}</button>
                  </div>
                ))}
                </>}
                {ordersTab === "sewing" && <>
                  <div className="eyebrow"><span /> {t.mySewing}</div>
                  {mySewing.length === 0 && <p>{t.noMySewing}</p>}
                  {mySewing.map(j => {
                    const flow: JobStatus[] = JOB_STATUSES.filter(s => s !== "cancelled");
                    const cur = flow.indexOf(j.status);
                    return (
                      <div key={j.id} className="my-order sew-job">
                        <div className="mo-head"><strong>{new Date(j.date).toLocaleDateString("en-NG")}</strong><span className={"sew-pill " + (j.status === "delivered" ? "ok" : j.status === "cancelled" ? "off" : "")}>{t.jobStatus[j.status]}</span></div>
                        <small>{j.tailor} · {j.garment}</small>
                        {!!j.sewDays && !!j.sewDaysAt && j.status !== "delivered" && j.status !== "cancelled" && !j.sewnPhoto && <small className="sew-days">⏱ {t.sewDays.replace("{n}", String(j.sewDays)).replace("{date}", new Date(Date.parse(j.sewDaysAt) + j.sewDays * 86400000).toLocaleDateString("en-NG"))}</small>}
                        {j.status !== "cancelled" && <ol className="sew-steps">{flow.map((s, i) => <li key={s} className={i === cur ? "now" : i < cur ? "done" : ""}>{t.jobStatus[s]}</li>)}</ol>}
                        <div className="mo-total">{t.ordTotal} {money(j.total)}</div>
                      </div>
                    );
                  })}
                </>}
              </>
            )}
          </div>
        </div>
      )}
      {checkout && (
        <CheckoutSheet
          t={t}
          order={checkout.order}
          step={checkout.step}
          settings={settings}
          tailors={tailors}
          money={money}
          groupLabel={groupLabel}
          supportPhone={supportPhone}
          canViewOrders={!!account}
          onPaid={paid => {
            if (paid) store.markOrderPaid(checkout.order);
            setCheckout({ order: paid ? { ...checkout.order, paid: true } : checkout.order, step: "ask" });
          }}
          onYes={() => setCheckout({ ...checkout, step: "tailor" })}
          onNo={() => setCheckout({ ...checkout, step: "done" })}
          onChoose={tl => { setCheckout(null); setViewTailor(tl); }}
          onViewOrders={() => { setCheckout(null); setOpenOrder(null); setOrdersTab("orders"); setOrdersOpen(true); }}
          onClose={() => setCheckout(null)}
        />
      )}
    </main>
  );
}
