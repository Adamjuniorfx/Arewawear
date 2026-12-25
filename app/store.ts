"use client";

import { useCallback, useEffect, useState } from "react";
import { cloudEnabled, useAuth, myUid, watchCollection, watchDoc, cloudSet, cloudSync, cloudRpc, cloudFetchDoc, cloudSave } from "./cloud";
import type { PayDetails } from "./auth";

export const px = (id: number, w = 900) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export type Product = { id: number; name: string; type: string; price: number; location: string; seller: string; image: string; tag: string; hidden?: boolean;
  ownerId?: string; stock?: number; soldOut?: boolean; desc?: string; sizes?: string[];
  monogram?: { fee: number; ways: string[] } | null };  // initials embroidered or stamped; ways: "embroidery" | "stamp"; null = off
export type SellerStore = { name: string; ownerId: string; desc: string; city: string; address: string; phone: string; open: boolean;
  bankName: string; accountName: string; accountNumber: string; codOk: boolean; pickupOk: boolean; deliveryOk: boolean; deliveryFee: number };
export const GARMENTS = ["Babban riga", "Kaftan / Senator", "Women's traditional wear", "Other custom outfit"];
export type Tailor = {
  name: string; city: string; rating: string; jobs: string; specialty: string; initials: string;
  phone: string; address: string;
  queueBase: number;      // clothes already waiting (you can adjust in Admin)
  avgDays: number;        // average days to finish one cloth
  workers: number;        // how many people sew at the same time
  accepting: boolean;     // taking new work?
  prices: Record<string, number>;
  // set by a tailor who created an account (see app/tailor)
  ownerId?: string;       // the account that owns this shop
  bio?: string;
  pay?: TailorPay;        // this tailor's own payment methods
};
export type TailorPay = { bankName: string; accountName: string; accountNumber: string; cashOk: boolean; depositPct: number };
export type Post = { id: string; tailor: string; ownerId?: string; title: string; price?: number; image: string; date: string };
export type Review = { id: string; uid?: string; tailor: string; name: string; rating: number; comment: string; date: string; sample?: boolean };
export type Message = { id: string; uid?: string; by?: string; tailor: string; from: "user" | "tailor"; text: string; date: string; auto?: boolean };
export type JobStatus = "new" | "cloth received" | "cutting" | "sewing" | "ready" | "delivered" | "cancelled";
export const JOB_STATUSES: JobStatus[] = ["new", "cloth received", "cutting", "sewing", "ready", "delivered", "cancelled"];
export type SewJob = {
  id: string; uid?: string; date: string; tailor: string; garment: string; notes: string; handover: "dropoff" | "collect";
  name: string; phone: string; measurements: Record<string, string>; tailorMeasures: boolean;
  payMethod: "transfer" | "cash" | "online"; payPlan: "full" | "deposit"; price: number; payNow: number; paid: boolean;
  delivery: "pickup" | "delivery"; address: string; fee: number; total: number; status: JobStatus;
  commissionPct?: number; commission?: number; // your percentage of the sewing price, not the delivery fee
  sewDays?: number; sewDaysAt?: string; // days the tailor says this cloth needs, and when he said it
  sewnPhoto?: string; sewnAt?: string; // photo of the finished cloth, added by the tailor; the buyer sees it in "My sewn cloth"
};
export type OrderStatus = "new" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
export type TrackKind = "confirmed" | "left" | "reached" | "out" | "arrived" | "received";
export type TrackStep = { at: string; kind: TrackKind; place?: string };
export type Order = { id: string; uid?: string; date: string; items: { name: string; size: string; qty: number; price: number; seller?: string; pid?: number; yard?: boolean; mono?: string; way?: string }[]; total: number; status: OrderStatus; by?: string; buyerPhone?: string; buyerAddress?: string; delivery?: "pickup" | "delivery"; payMethod?: "transfer" | "cash"; fee?: number; commissionPct?: number; commission?: number; track?: TrackStep[]; paid?: boolean };
export type RequestStatus = "new" | "quoted" | "in progress" | "done" | "cancelled";
export type CustomRequest = { id: string; uid?: string; date: string; name: string; phone: string; location: string; garment: string; tailor: string; measurements: string; details: string; status: RequestStatus };
export type Settings = { whatsapp: string; announcementEn: string; announcementHa: string; adminPin: string; bankName: string; accountName: string; accountNumber: string; deliveryFee: number; commissionPct: number };

export const ORDER_STATUSES: OrderStatus[] = ["new", "confirmed", "processing", "shipped", "delivered", "cancelled"];
export const REQUEST_STATUSES: RequestStatus[] = ["new", "quoted", "in progress", "done", "cancelled"];
export const TYPES = ["Men's wear", "Textiles", "Women's wear", "Readymate", "Caps & accessories", "Monogram"];

export const defaultProducts: Product[] = [
  { id: 1, name: "Classic Senator Set", type: "Men's wear", price: 38000, location: "Kano", seller: "Musa Couture", image: px(32184660), tag: "Bestseller" },
  { id: 2, name: "Embroidered Kaftan", type: "Men's wear", price: 52000, location: "Gombe", seller: "Arewa Stitches", image: px(31856861), tag: "Hand-finished" },
  { id: 3, name: "Elegant Modest Set", type: "Women's wear", price: 45000, location: "Kaduna", seller: "Zahra Fashion House", image: px(32241166), tag: "New arrival" },
  { id: 4, name: "Premium Babban Riga", type: "Men's wear", price: 68000, location: "Katsina", seller: "Musa Couture", image: px(32810664), tag: "Premium" },
  { id: 5, name: "Traditional Two-Piece", type: "Women's wear", price: 42000, location: "Abuja", seller: "Aisha Designs", image: px(39134411), tag: "Popular" },
  { id: 6, name: "Modern Kaftan", type: "Men's wear", price: 35000, location: "Bauchi", seller: "Northern Threads", image: px(20315579), tag: "Ready to ship" },
];

const P = (a: number, b: number, c: number, d: number) => ({ "Babban riga": a, "Kaftan / Senator": b, "Women's traditional wear": c, "Other custom outfit": d });
export const defaultTailors: Tailor[] = [
  { name: "Musa Couture", city: "Kano, Kano State", rating: "4.9", jobs: "320+", specialty: "Babban riga · Senator · Kaftan", initials: "MC", phone: "", address: "Sabon Gari Market, Kano", queueBase: 8, avgDays: 3, workers: 3, accepting: true, prices: P(25000, 15000, 18000, 20000) },
  { name: "Aisha Designs", city: "Gombe, Gombe State", rating: "4.8", jobs: "180+", specialty: "Women's traditional · Modest wear", initials: "AD", phone: "", address: "Pantami, Gombe", queueBase: 5, avgDays: 4, workers: 2, accepting: true, prices: P(22000, 14000, 20000, 18000) },
  { name: "Northern Threads", city: "Kaduna, Kaduna State", rating: "4.7", jobs: "145+", specialty: "Modern traditional · Bespoke", initials: "NT", phone: "", address: "Kawo, Kaduna", queueBase: 12, avgDays: 5, workers: 2, accepting: true, prices: P(28000, 17000, 19000, 24000) },
];
export const defaultReviews: Review[] = [
  { id: "r1", tailor: "Musa Couture", name: "Ibrahim S.", rating: 5, comment: "Babban riga came out perfect and ready before Sallah. The embroidery is neat.", date: "2026-10-12", sample: true },
  { id: "r2", tailor: "Musa Couture", name: "Yusuf M.", rating: 5, comment: "Fast and honest about the price. Will bring more cloth.", date: "2026-09-28", sample: true },
  { id: "r3", tailor: "Aisha Designs", name: "Fatima A.", rating: 5, comment: "The fit is beautiful and she listens to what you want.", date: "2026-11-02", sample: true },
  { id: "r4", tailor: "Aisha Designs", name: "Hauwa K.", rating: 4, comment: "Lovely work, took one extra day but worth it.", date: "2026-10-20", sample: true },
  { id: "r5", tailor: "Northern Threads", name: "Danjuma B.", rating: 4, comment: "Very good bespoke kaftan. A bit busy so I waited a week.", date: "2026-10-05", sample: true },
];

// 👉 Change the default admin PIN here (you can also change it inside the admin page).
// The support team's name in the chat. Buyers' messages to it are answered on the admin Messages tab.
export const SUPPORT_NAME = "ArewaWear Support";
export const SUPPORT_EMAIL = "arewawearsupport@gmail.com";
export const defaultSettings: Settings = { whatsapp: "2348000000000", announcementEn: "", announcementHa: "", adminPin: "arewa2026", bankName: "", accountName: "", accountNumber: "", deliveryFee: 2000, commissionPct: 10 };

const KEYS = { products: "aw-products", tailors: "aw-tailors", orders: "aw-orders", requests: "aw-requests", settings: "aw-settings", reviews: "aw-reviews", messages: "aw-messages", jobs: "aw-jobs", posts: "aw-posts", stores: "aw-stores" };

export const normTailor = (t: Partial<Tailor> & { name: string }): Tailor => {
  const d = defaultTailors.find(x => x.name === t.name);
  return { city: "", rating: "4.5", jobs: "0+", specialty: "", initials: "", phone: "", address: "", queueBase: 0, avgDays: 4, workers: 2, accepting: true,
    prices: d ? d.prices : P(25000, 15000, 18000, 20000), ...t } as Tailor;
};
/** Payment details for a tailor: their own if they filled them in, otherwise the shop-wide ones from Admin. */
export const tailorPay = (t: Tailor, s: Settings): TailorPay => {
  const own = t.pay && t.pay.bankName && t.pay.accountNumber;
  return {
    bankName: own ? t.pay!.bankName : s.bankName, accountName: own ? t.pay!.accountName : s.accountName, accountNumber: own ? t.pay!.accountNumber : s.accountNumber,
    cashOk: t.pay ? t.pay.cashOk : true, depositPct: Math.min(100, Math.max(10, t.pay?.depositPct ?? 50)),
  };
};
/** The payment account a person has on file: a seller's or tailor's shop record, or a buyer's own. */
export const payOf = (acc: { id: string; role: string; pay?: PayDetails }, stores: SellerStore[], tailors: Tailor[]): PayDetails | null => {
  if (acc.role === "seller") {
    const s = stores.find(x => x.ownerId === acc.id);
    return s ? { bankName: s.bankName, accountName: s.accountName, accountNumber: s.accountNumber } : null;
  }
  if (acc.role === "tailor") {
    const t = tailors.find(x => x.ownerId === acc.id);
    return t?.pay ? { bankName: t.pay.bankName, accountName: t.pay.accountName, accountNumber: t.pay.accountNumber } : null;
  }
  return acc.pay ?? null;
};
export const tailorQueue = (t: Tailor, jobs: SewJob[]) =>
  t.queueBase + jobs.filter(j => j.tailor === t.name && ["new", "cloth received", "cutting", "sewing"].includes(j.status)).length;
export const tailorRating = (t: Tailor, reviews: Review[]) => {
  const r = reviews.filter(x => x.tailor === t.name);
  return r.length ? { avg: r.reduce((n, x) => n + x.rating, 0) / r.length, count: r.length } : { avg: parseFloat(t.rating) || 0, count: 0 };
};
/** Your percentage of each transaction, from Admin settings (10 until it is changed). */
export const commissionRate = (s: { commissionPct?: number }) => (typeof s.commissionPct === "number" ? s.commissionPct : 10);
/** Your share of a goods price, in whole naira. Delivery fees are not part of it. */
export const commissionOn = (goods: number, pct: number) => Math.round(goods * Math.min(100, Math.max(0, pct)) / 100);

function read<T>(k: string, d: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
}
function write(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
}
export const uid = () => "AW-" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 46656).toString(36).toUpperCase();

/**
 * All shop data lives here. Right now it is saved in the browser/phone (localStorage).
 * To go "live for everyone", replace read()/write() with calls to Supabase (see SUPABASE-SETUP.md) or your own API —
 * the rest of the app does not need to change.
 */
const slug = (n: string) => n.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tailor";
const stripPin = (st: Settings) => { const { adminPin, ...rest } = st; void adminPin; return rest; };

export function useStore() {
  const [products, setP] = useState<Product[]>(defaultProducts);
  const [tailors, setT] = useState<Tailor[]>(defaultTailors);
  const [orders, setO] = useState<Order[]>([]);
  const [requests, setR] = useState<CustomRequest[]>([]);
  const [settings, setS] = useState<Settings>(defaultSettings);
  const [reviews, setRv] = useState<Review[]>(defaultReviews);
  const [messages, setMs] = useState<Message[]>([]);
  const [jobs, setJ] = useState<SewJob[]>([]);
  const [posts, setPo] = useState<Post[]>([]);
  const [stores, setSt] = useState<SellerStore[]>([]);
  const [seeded, setSeeded] = useState(false);
  const auth = useAuth();
  const cloud = cloudEnabled;

  const load = useCallback(() => {
    setP(read(KEYS.products, defaultProducts));
    setT(read<Tailor[]>(KEYS.tailors, defaultTailors).map(normTailor));
    setRv(read(KEYS.reviews, defaultReviews));
    setMs(read(KEYS.messages, []));
    setJ(read(KEYS.jobs, []));
    setO(read(KEYS.orders, []));
    setR(read(KEYS.requests, []));
    setS({ ...defaultSettings, ...read<Partial<Settings>>(KEYS.settings, {}) });
  }, []);

  // ---- local mode (no backend): device storage ----
  useEffect(() => {
    if (cloud) return;
    load();
    const on = () => load();
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, [load, cloud]);

  // tailors' "recent work" posts are kept on the device in both modes for now
  // device mode: posts and seller stores are read from this phone's storage
  useEffect(() => {
    if (cloud) return;
    const l = () => { setPo(read<Post[]>(KEYS.posts, [])); setSt(read<SellerStore[]>(KEYS.stores, [])); };
    l(); window.addEventListener("storage", l); window.addEventListener("aw-posts", l); window.addEventListener("aw-stores", l);
    return () => { window.removeEventListener("storage", l); window.removeEventListener("aw-posts", l); window.removeEventListener("aw-stores", l); };
  }, [cloud]);
  const saveStores = (v: SellerStore[]) => {
    if (cloud) { cloudSync("stores", stores, v, x => slug(x.name)); setSt(v); return; }
    setSt(v); write(KEYS.stores, v); try { window.dispatchEvent(new Event("aw-stores")); } catch {}
  };
  const ensureStore = (acc: { id: string; username: string; phone: string; city?: string; state?: string; address: string }) => {
    const list = cloud ? stores : read<SellerStore[]>(KEYS.stores, []);
    if (list.some(x => x.ownerId === acc.id)) { if (!cloud) setSt(list); return; }
    const taken = (n: string) => list.some(x => x.name.toLowerCase() === n.toLowerCase()) || (cloud ? tailors : read<Tailor[]>(KEYS.tailors, defaultTailors)).some(x => x.name.toLowerCase() === n.toLowerCase());
    let name = acc.username, n = 2;
    while (taken(name)) name = acc.username + n++;
    saveStores([...list, { name, ownerId: acc.id, desc: "", city: [acc.city, acc.state].filter(Boolean).join(", "), address: acc.address, phone: acc.phone, open: true,
      bankName: "", accountName: "", accountNumber: "", codOk: true, pickupOk: true, deliveryOk: true, deliveryFee: 2000 }]);
  };
  /** Save a seller's store. A new store name is carried over to their products and chats. */
  const saveStoreProfile = (oldName: string, st: SellerStore): string | null => {
    const list = cloud ? stores : read<SellerStore[]>(KEYS.stores, []);
    const clash = list.some(x => x.name.toLowerCase() === st.name.toLowerCase() && x.ownerId !== st.ownerId) || (cloud ? tailors : read<Tailor[]>(KEYS.tailors, defaultTailors)).some(x => x.name.toLowerCase() === st.name.toLowerCase());
    if (clash) return "taken";
    if (cloud && oldName !== st.name) cloudRpc("rename_shop", { p_old: oldName, p_new: st.name }).catch(e => console.warn("rename", e));
    saveStores(list.map(x => (x.ownerId === st.ownerId ? st : x)));
    if (!cloud && oldName !== st.name) {
      saveProducts(read<Product[]>(KEYS.products, defaultProducts).map(p => (p.ownerId === st.ownerId ? { ...p, seller: st.name, location: st.city || p.location } : p)));
      saveMessages(read<Message[]>(KEYS.messages, []).map(m => (m.tailor === oldName ? { ...m, tailor: st.name } : m)));
    }
    return null;
  };
  const savePosts = (v: Post[]) => {
    if (cloud) { cloudSync("posts", posts, v, p => p.id); setPo(v); return; }
    setPo(v); write(KEYS.posts, v); try { window.dispatchEvent(new Event("aw-posts")); } catch {}
  };

  // ---- cloud mode: live data from Supabase ----
  const [live, setLive] = useState({ products: false, tailors: false, reviews: false, stores: false });
  // the app shows its loader until the first live data arrives; after 12 seconds it stops waiting, so a slow or failed connection never spins forever
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(t); }, []);
  const waiting = cloud && !slow && (!auth.ready || (!!auth.uid && !(live.products && live.tailors)));
  const [jobRows, setJobRows] = useState<SewJob[]>([]);
  const [queueRows, setQueueRows] = useState<SewJob[]>([]);
  useEffect(() => {
    if (!cloud || !auth.ready || !auth.uid) return;
    const off = [
      watchDoc("config/meta", d => setSeeded(!!d)),
      watchDoc("config/settings", d => setS({ ...defaultSettings, ...(d as Partial<Settings> | null ?? {}) })),
      watchCollection("products", r => { setP((r as Product[]).sort((a, b) => a.id - b.id)); setLive(v => ({ ...v, products: true })); }),
      watchCollection("tailors", r => { setT((r as Tailor[]).map(normTailor)); setLive(v => ({ ...v, tailors: true })); }),
      watchCollection("reviews", r => { setRv((r as Review[]).sort((a, b) => (a.date < b.date ? 1 : -1))); setLive(v => ({ ...v, reviews: true })); }),
      // the database only returns what this person may see: their own chats and orders, or their shop's
      watchCollection("messages", r => setMs((r as Message[]).sort((a, b) => (a.date < b.date ? -1 : 1)))),
      watchCollection("stores", r => { setSt(r as SellerStore[]); setLive(v => ({ ...v, stores: true })); }),
      watchCollection("posts", r => setPo((r as Post[]).sort((a, b) => (a.date < b.date ? 1 : -1)))),
      watchCollection("orders", r => setO((r as Order[]).sort((a, b) => (a.date < b.date ? 1 : -1)))),
      watchCollection("jobs", r => setJobRows(r as SewJob[])),
    ];
    if (auth.isAdmin) {
      off.push(watchCollection("requests", r => setR((r as CustomRequest[]).sort((a, b) => (a.date < b.date ? 1 : -1)))));
    }
    // everyone sees the public queue (tailor + status of each job), never customer details
    off.push(watchCollection("queue", r => setQueueRows(r as unknown as SewJob[])));
    return () => off.forEach(f => f());
  }, [cloud, auth.ready, auth.uid, auth.isAdmin]);
  // the jobs list is the shop's own jobs (full details) plus the public queue for the rest
  useEffect(() => {
    if (!cloud) return;
    const byId = new Map<string, SewJob>();
    queueRows.forEach(j => byId.set(j.id, j));
    jobRows.forEach(j => byId.set(j.id, j));
    setJ(Array.from(byId.values()).sort((a, b) => (a.date < b.date ? 1 : -1)));
  }, [cloud, jobRows, queueRows]);
  const shopsReady = !cloud || (live.tailors && live.stores);

  // before the owner publishes the starter data, everyone sees the starter shop
  const showStarter = cloud && !seeded;
  const pView = showStarter ? defaultProducts : products;
  const tView = showStarter ? defaultTailors : tailors;
  const rView = showStarter ? defaultReviews : reviews;
  void live;

  // compare against what is shown (pView), so starter products are not sent as new rows
  const saveProducts = (v: Product[]) => { setP(v); cloud ? cloudSync("products", pView, v, p => String(p.id)) : write(KEYS.products, v); };
  const saveTailors = (v: Tailor[]) => { setT(v); cloud ? cloudSync("tailors", tailors, v, t => slug(t.name)) : write(KEYS.tailors, v); };
  const saveOrders = (v: Order[]) => { setO(v); cloud ? cloudSync("orders", orders, v, o => o.id) : write(KEYS.orders, v); };
  const saveRequests = (v: CustomRequest[]) => { setR(v); cloud ? cloudSync("requests", requests, v, r => r.id) : write(KEYS.requests, v); };
  const saveSettings = (v: Settings) => { setS(v); cloud ? cloudSet("config", "settings", stripPin(v)) : write(KEYS.settings, v); };
  const saveReviews = (v: Review[]) => { setRv(v); cloud ? cloudSync("reviews", reviews, v, r => r.id) : write(KEYS.reviews, v); };
  const saveMessages = (v: Message[]) => { setMs(v); cloud ? cloudSync("messages", messages, v, m => m.id) : write(KEYS.messages, v); };
  const saveJobs = (v: SewJob[]) => { setJ(v); cloud ? cloudSync("jobs", jobs, v, j => j.id, { name: "queue", pick: j => ({ id: j.id, tailor: j.tailor, status: j.status, date: j.date }) }) : write(KEYS.jobs, v); };

  // storefront helpers. In cloud mode each one writes a single new document, so two customers never overwrite each other.
  // returns the saved order so checkout can show it straight away
  const addOrder = (o: Omit<Order, "id" | "date" | "status">): Order => {
    const next: Order = { ...o, id: uid(), date: new Date().toISOString(), status: "new" };
    if (cloud) {
      const stored: Order = { ...next, uid: myUid() };
      cloudSet("orders", next.id, stored);
      return stored;
    }
    saveOrders([next, ...read<Order[]>(KEYS.orders, [])]);
    return next;
  };
  // the buyer says they paid by bank transfer; the seller checks the account and confirms it
  const markOrderPaid = (o: Order) => {
    if (cloud) cloudSet("orders", o.id, { ...o, paid: true, uid: o.uid ?? myUid() });
    else saveOrders(read<Order[]>(KEYS.orders, []).map(x => (x.id === o.id ? { ...x, paid: true } : x)));
  };
  const addRequest = (r: Omit<CustomRequest, "id" | "date" | "status">) => {
    const next: CustomRequest = { ...r, id: uid(), date: new Date().toISOString(), status: "new" };
    if (cloud) cloudSet("requests", next.id, { ...next, uid: myUid() });
    else saveRequests([next, ...read<CustomRequest[]>(KEYS.requests, [])]);
  };
  const addReview = (r: Omit<Review, "id" | "date">) => {
    const next: Review = { ...r, id: uid(), date: new Date().toISOString().slice(0, 10) };
    if (cloud) cloudSet("reviews", next.id, { ...next, uid: myUid() });
    else saveReviews([next, ...read<Review[]>(KEYS.reviews, defaultReviews)]);
  };
  const addMessage = (m: Omit<Message, "id" | "date">) => {
    const next: Message = { ...m, id: uid(), date: new Date().toISOString() };
    // a shop's reply is stored under the customer's id so the customer can see it
    const threadUid = m.from === "tailor" ? messages.find(x => x.tailor === m.tailor && (x.by ?? "") === (m.by ?? "") && x.uid)?.uid : undefined;
    if (cloud) cloudSet("messages", next.id, { ...next, uid: m.uid || threadUid || myUid() });
    else saveMessages([...read<Message[]>(KEYS.messages, []), next]);
  };
  const addJob = (j: Omit<SewJob, "id" | "date" | "status">) => {
    const job: SewJob = { ...j, id: uid(), date: new Date().toISOString(), status: "new" };
    if (cloud) {
      cloudSet("jobs", job.id, { ...job, uid: myUid() });
      cloudSet("queue", job.id, { id: job.id, tailor: job.tailor, status: job.status, date: job.date });
    } else saveJobs([job, ...read<SewJob[]>(KEYS.jobs, [])]);
    return job;
  };

  /** Make sure a tailor account has a shop record. Reads storage fresh so nothing is overwritten. */
  const ensureTailor = (acc: { id: string; username: string; phone: string; city?: string; state?: string; address: string }) => {
    const list = cloud ? tailors : read<Tailor[]>(KEYS.tailors, defaultTailors).map(normTailor);
    if (list.some(t => t.ownerId === acc.id)) { if (!cloud) setT(list); return; }
    let name = acc.username, n = 2;
    while (list.some(t => t.name.toLowerCase() === name.toLowerCase()) || (cloud && stores.some(x => x.name.toLowerCase() === name.toLowerCase()))) name = acc.username + n++;
    const shop: Tailor = normTailor({
      name, city: [acc.city, acc.state].filter(Boolean).join(", "), rating: "0", jobs: "0", specialty: "", initials: name.slice(0, 2).toUpperCase(),
      phone: acc.phone, address: acc.address, queueBase: 0, avgDays: 5, workers: 1, accepting: false, ownerId: acc.id,
      pay: { bankName: "", accountName: "", accountNumber: "", cashOk: true, depositPct: 50 },
    });
    if (cloud) { cloudSync("tailors", tailors, [...list, shop], t => slug(t.name)); return; }
    const next = [...list, shop]; setT(next); write(KEYS.tailors, next);
  };
  /** Save a tailor's profile. If the shop name changed, everything that points at the old name is moved to the new one. */
  const saveTailorProfile = (oldName: string, shop: Tailor): string | null => {
    const clash = tailors.some(t => t.name.toLowerCase() === shop.name.toLowerCase() && t.ownerId !== shop.ownerId);
    if (clash) return "taken";
    if (cloud && oldName !== shop.name) cloudRpc("rename_shop", { p_old: oldName, p_new: shop.name }).catch(e => console.warn("rename", e));
    saveTailors(tailors.map(t => (t.ownerId && t.ownerId === shop.ownerId ? shop : t)));
    if (!cloud && oldName !== shop.name) {
      const mv = <X extends { tailor: string }>(a: X[]) => a.map(x => (x.tailor === oldName ? { ...x, tailor: shop.name } : x));
      saveReviews(mv(read<Review[]>(KEYS.reviews, defaultReviews))); saveJobs(mv(read<SewJob[]>(KEYS.jobs, [])));
      saveMessages(mv(read<Message[]>(KEYS.messages, []))); savePosts(mv(read<Post[]>(KEYS.posts, [])));
    }
    return null;
  };

  /** A tailor sets his own queue and timing. Only those three fields change, and a refused save is reported, not hidden. */
  const saveShopCapacity = async (ownerId: string, cap: { queueBase: number; avgDays: number; workers: number }): Promise<void> => {
    const mine = tailors.find(t => !!t.ownerId && t.ownerId === ownerId);
    if (!mine) throw new Error("no shop");
    if (!cloud) { saveTailors(tailors.map(t => (t === mine ? { ...t, ...cap } : t))); return; }
    const id = slug(mine.name);
    const row = (await cloudFetchDoc("tailors", id)) as Tailor | null; // a fresh copy, so nothing else on the record is overwritten
    if (!row || row.ownerId !== ownerId) throw new Error("not your shop");
    await cloudSave("tailors", id, { ...row, ...cap });
    setT(v => v.map(t => (t.ownerId === ownerId ? { ...t, ...cap } : t)));
  };
  /** Save a seller's or tailor's payment account on their shop record. Returns null when saved, "noshop" without a shop, or "fail". */
  const savePayFor = async (acc: { id: string; role: string }, pay: PayDetails): Promise<string | null> => {
    const fields = { bankName: pay.bankName, accountName: pay.accountName, accountNumber: pay.accountNumber };
    if (!acc.id) return "fail";
    if (acc.role === "seller") {
      const list = cloud ? stores : read<SellerStore[]>(KEYS.stores, []);
      const s = list.find(x => x.ownerId === acc.id);
      if (!s) return "noshop";
      const row: SellerStore = { ...s, ...fields };
      if (!cloud) { saveStores(list.map(x => (x.ownerId === acc.id ? row : x))); return null; }
      try { await cloudSave("stores", slug(s.name), row, acc.id); } catch (e) { console.warn("payment account", e); return "fail"; }
      setSt(v => v.map(x => (x.ownerId === acc.id ? row : x)));
      return null;
    }
    if (acc.role === "tailor") {
      const list = cloud ? tailors : read<Tailor[]>(KEYS.tailors, defaultTailors).map(normTailor);
      const t = list.find(x => x.ownerId === acc.id);
      if (!t) return "noshop";
      const row: Tailor = { ...t, pay: { cashOk: true, depositPct: 50, ...t.pay, ...fields } };
      if (!cloud) { saveTailors(list.map(x => (x.ownerId === acc.id ? row : x))); return null; }
      try { await cloudSave("tailors", slug(t.name), row, acc.id); } catch (e) { console.warn("payment account", e); return "fail"; }
      setT(v => v.map(x => (x.ownerId === acc.id ? row : x)));
      return null;
    }
    return "fail";
  };
  const exportAll = () => JSON.stringify({ products: pView, tailors: tView, orders, requests, settings: stripPin(settings), reviews: rView, messages, jobs, posts, stores }, null, 2);
  const importAll = (json: string) => {
    const d = JSON.parse(json);
    if (d.products) saveProducts(d.products);
    if (d.tailors) saveTailors(d.tailors.map(normTailor));
    if (d.reviews) saveReviews(d.reviews);
    if (d.messages) saveMessages(d.messages);
    if (d.jobs) saveJobs(d.jobs);
    if (d.orders) saveOrders(d.orders);
    if (d.requests) saveRequests(d.requests);
    if (d.posts) savePosts(d.posts);
    if (d.stores) saveStores(d.stores);
    if (d.settings) saveSettings({ ...defaultSettings, ...d.settings });
  };
  const resetAll = () => {
    saveProducts(defaultProducts); saveTailors(defaultTailors); saveOrders([]); saveRequests([]); saveReviews(defaultReviews); saveMessages([]); saveJobs([]); savePosts([]); saveStores([]);
    saveSettings({ ...defaultSettings, adminPin: settings.adminPin, whatsapp: settings.whatsapp });
  };

  /** Cloud only: copy the starter shop (or the current data) into Supabase so everyone sees it. */
  const publishToCloud = async () => {
    if (!cloud || !auth.isAdmin) return;
    await cloudSync("products", [] as Product[], pView, p => String(p.id));
    await cloudSync("tailors", [] as Tailor[], tView, t => slug(t.name));
    await cloudSync("reviews", [] as Review[], rView, r => r.id);
    await cloudSet("config", "settings", stripPin(settings));
    await cloudSet("config", "meta", { seeded: true });
  };

  return {
    products: pView, tailors: tView, orders, requests, settings, reviews: rView, messages, jobs, posts, savePosts, stores, saveStores, ensureStore, saveStoreProfile, ensureTailor, saveTailorProfile, saveShopCapacity, savePayFor,
    saveReviews, saveMessages, saveJobs, addReview, addMessage, addJob, saveProducts, saveTailors, saveOrders, saveRequests, saveSettings, addOrder, markOrderPaid, addRequest,
    exportAll, importAll, resetAll,
    shopsReady,
    cloud: { enabled: cloud, ready: auth.ready, isAdmin: auth.isAdmin, email: auth.email, seeded, publish: publishToCloud, loading: waiting },
  };
}
