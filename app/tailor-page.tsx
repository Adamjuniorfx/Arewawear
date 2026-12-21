"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, MapPin, MessageCircle, Phone, Scissors, Star, X, Send, Check } from "lucide-react";
import { dict } from "./i18n";
import { GARMENTS, readyInDays, tailorPay, tailorQueue, tailorRating, commissionRate, commissionOn, type SewJob, type Tailor, type useStore } from "./store";

type T = (typeof dict)["en"];
import { fullAddress, type Account } from "./auth";
type Store = ReturnType<typeof useStore>;
const money = (n: number) => "₦" + n.toLocaleString("en-NG");
const digits = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "234" + d.slice(1) : d; };
export const waTo = (num: string, msg: string) => `https://wa.me/${digits(num)}?text=${encodeURIComponent(msg)}`;

export function Stars({ value, size = 16, onPick }: { value: number; size?: number; onPick?: (n: number) => void }) {
  return (
    <span className="stars" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map(n => (
        <button type="button" key={n} disabled={!onPick} onClick={() => onPick?.(n)} className={n <= Math.round(value) ? "st on" : "st"} aria-label={`${n}`}>
          <Star size={size} fill={n <= Math.round(value) ? "currentColor" : "none"} />
        </button>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  TAILOR PAGE                                                        */
/* ------------------------------------------------------------------ */
export function TailorPage({ t, account, tailor, store, onClose, onChat, onSew }: { t: T; account?: Account | null; tailor: Tailor; store: Store; onClose: () => void; onChat: () => void; onSew: () => void }) {
  const queue = tailorQueue(tailor, store.jobs);
  const { avg, count } = tailorRating(tailor, store.reviews);
  const days = readyInDays(tailor, queue);
  const reviews = store.reviews.filter(r => r.tailor === tailor.name);
  const posts = store.posts.filter(p => p.tailor === tailor.name);
  const contact = tailor.phone || store.settings.whatsapp;
  const [rate, setRate] = useState(5);
  const [rn, setRn] = useState(account?.username ?? "");
  const [rc, setRc] = useState("");
  const [thanks, setThanks] = useState(false);
  const garmentLabels = t.mOpts.slice(1);

  function post(e: React.FormEvent) {
    e.preventDefault();
    if (!rc.trim()) return;
    store.addReview({ tailor: tailor.name, name: rn.trim() || "Guest", rating: rate, comment: rc.trim() });
    setRn(account?.username ?? ""); setRc(""); setRate(5); setThanks(true); setTimeout(() => setThanks(false), 3000);
  }

  return (
    <div className="tp" role="dialog" aria-modal="true">
      <div className="tp-bar"><button className="tp-back" onClick={onClose}>← {t.tpBack}</button></div>
      <div className="tp-body">
        <header className="tp-head">
          <div className="tailor-avatar big">{tailor.initials}</div>
          <div>
            <h1>{tailor.name}</h1>
            <div className="tailor-location"><MapPin size={14} />{tailor.city}</div>
            <div className="tp-rating">{avg > 0 ? <><Stars value={avg} /> <strong>{avg.toFixed(1)}</strong> <small>({count > 0 ? count : tailor.jobs} {count > 0 ? t.tpRatingCount : t.orders})</small></> : <strong>{t.tpNew}</strong>}</div>
            <span className={tailor.accepting ? "tp-pill ok" : "tp-pill no"}>{tailor.accepting ? t.tpAccepting : t.tpBusy}</span>
          </div>
        </header>
        <p className="pm-desc">{tailor.bio || (tailor.specialty ? t.tailorBio.replace("{name}", tailor.name).replace("{city}", tailor.city).replace("{specialty}", tailor.specialty) : tailor.name + (tailor.city ? " · " + tailor.city : ""))}</p>

        <div className="tp-stats">
          <div><small>{t.tpQueue}</small><strong>{queue}</strong><span>{t.tpClothes}</span></div>
          <div><small>{t.tpAvg}</small><strong>{tailor.avgDays}</strong><span>{t.tpPerCloth}</span></div>
          <div><small>{t.orders}</small><strong>{tailor.jobs}</strong><span>{t.tpDays === "days" ? "completed" : "an kammala"}</span></div>
        </div>
        <div className="tp-ready">⏱ {t.tpReady.replace("{n}", String(days))}</div>

        <h2 className="tp-h">{t.tpPrices}</h2>
        <div className="tp-prices">
          {GARMENTS.map((g, i) => <div key={g}><span>{garmentLabels[i]}</span><strong>{t.tpFrom} {money(tailor.prices[g] ?? 0)}</strong></div>)}
        </div>
        {posts.length > 0 && <>
          <h2 className="tp-h">{t.tpWork}</h2>
          <div className="tp-gallery">{posts.map(p => <figure key={p.id}><img src={p.image} alt={p.title} loading="lazy" /><figcaption>{p.title}{p.price ? <b> · {money(p.price)}</b> : null}</figcaption></figure>)}</div>
        </>}
        {tailor.address && <p className="tp-addr"><MapPin size={14} /> {t.tpAddress}: {tailor.address}</p>}

        <h2 className="tp-h">{t.tpContact}</h2>
        <div className="tp-contact">
          <a className="ad-call" href={`tel:+${digits(contact)}`}><Phone size={17} /> {t.tpCall}</a>
          <button className="ad-chat" onClick={onChat}><Send size={17} /> {t.tpChat}</button>
        </div>

        <button className="primary-btn full tp-give" disabled={!tailor.accepting} onClick={onSew}><Scissors size={17} /> {t.tpGive} <ArrowRight size={16} /></button>

        <h2 className="tp-h">{t.tpReviews} ({reviews.length})</h2>
        <div className="tp-reviews">
          {reviews.length === 0 && <div className="empty">{t.tpNoReviews}</div>}
          {reviews.map(r => (
            <article key={r.id}>
              <div className="rv-top"><strong>{r.name}</strong>{r.sample && <em className="rv-sample">{t.tpSample}</em>}<Stars value={r.rating} size={13} /><small>{r.date}</small></div>
              <p>{r.comment}</p>
            </article>
          ))}
        </div>

        <form className="tp-review-form" onSubmit={post}>
          <h3>{t.tpWrite}</h3>
          <Stars value={rate} size={26} onPick={setRate} />
          <input value={rn} onChange={e => setRn(e.target.value)} placeholder={t.tpYourName} />
          <textarea required value={rc} onChange={e => setRc(e.target.value)} placeholder={t.tpComment} />
          <button className="primary-btn">{t.tpPost}</button>
          {thanks && <div className="tp-thanks"><Check size={15} /> {t.tpThanks}</div>}
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  CHAT                                                               */
/* ------------------------------------------------------------------ */
export function ChatSheet({ t, account, tailor, store, onClose }: { t: T; account?: Account | null; tailor: Tailor; store: Store; onClose: () => void }) {
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const by = account?.username ?? "";
  const msgs = store.messages.filter(m => m.tailor === tailor.name && (m.by ?? "") === by);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs.length]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    const first = msgs.length === 0;
    store.addMessage({ tailor: tailor.name, by, from: "user", text: v });
    if (first) setTimeout(() => store.addMessage({ tailor: tailor.name, by, from: "tailor", text: t.chAuto.replace("{name}", tailor.name), auto: true }), 700);
    setText("");
  }

  return (
    <div className="modal-backdrop chat-bd" onClick={onClose}>
      <div className="chat" onClick={e => e.stopPropagation()}>
        <div className="chat-h"><div className="tailor-avatar">{tailor.initials}</div><strong>{t.chTitle.replace("{name}", tailor.name)}</strong><button onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        <div className="chat-list">
          {msgs.length === 0 && <div className="chat-empty">{t.chEmpty}</div>}
          {msgs.map(m => (
            <div key={m.id} className={m.from === "user" ? "bubble me" : "bubble"}>
              {m.text}
              <small>{m.auto ? t.chAutoTag + " · " : ""}{new Date(m.date).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}</small>
            </div>
          ))}
          <div ref={end} />
        </div>
        <form className="chat-f" onSubmit={send}><input value={text} onChange={e => setText(e.target.value)} placeholder={t.chPh} /><button aria-label={t.chSend}><Send size={18} /></button></form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  SEWING ORDER WIZARD                                                */
/* ------------------------------------------------------------------ */
const MEAS = ["neck", "chest", "waist", "hip", "shoulder", "sleeve", "length", "trouser"] as const;

export function SewWizard({ t, account, tailor, store, onBack, onClose, onChat }: { t: T; account?: Account | null; tailor: Tailor; store: Store; onBack: () => void; onClose: () => void; onChat: () => void }) {
  const { settings } = store;
  const garmentLabels = t.mOpts.slice(1);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<SewJob | null>(null);
  const [d, setD] = useState({
    garment: GARMENTS[0], notes: "", name: account?.username ?? "", phone: account?.phone ?? "", handover: "dropoff" as "dropoff" | "collect",
    meas: {} as Record<string, string>, tailorMeasures: false,
    payMethod: "transfer" as "transfer" | "cash" | "online", payPlan: "deposit" as "full" | "deposit",
    delivery: "pickup" as "pickup" | "delivery", address: account ? fullAddress(account) : "",
  });
  const set = (p: Partial<typeof d>) => { setD(x => ({ ...x, ...p })); setErr(""); };

  const price = tailor.prices[d.garment] ?? 0;
  const fee = d.delivery === "delivery" ? settings.deliveryFee : 0;
  const total = price + fee;
  const tp = tailorPay(tailor, settings);
  const depAmt = Math.round(price * tp.depositPct / 100);
  const payNow = d.payMethod === "cash" ? 0 : d.payPlan === "deposit" ? depAmt : price;
  const hasBank = !!(tp.accountNumber && tp.bankName);
  const gLabel = garmentLabels[GARMENTS.indexOf(d.garment)];

  function next() {
    if (step === 0 && (!d.name.trim() || !d.phone.trim())) return setErr(t.wErr);
    if (step === 3 && d.delivery === "delivery" && !d.address.trim()) return setErr(t.wErrAddr);
    setErr(""); setStep(s => s + 1);
  }

  function confirm() {
    const measurements: Record<string, string> = Object.fromEntries((Object.entries(d.meas) as [string, string][]).filter(([, v]) => v.trim()));
    const job = store.addJob({
      tailor: tailor.name, garment: d.garment, notes: d.notes, handover: d.handover, name: d.name.trim(), phone: d.phone.trim(),
      measurements, tailorMeasures: d.tailorMeasures, payMethod: d.payMethod, payPlan: d.payPlan, price, payNow, paid: false,
      delivery: d.delivery, address: d.address, fee, total,
      commissionPct: commissionRate(settings), commission: commissionOn(price, commissionRate(settings)),
    });
    setDone(job);
  }

  const summaryText = (j: SewJob) => [
    t.wWaHello.replace("{name}", tailor.name), `${t.w5Ref}: ${j.id}`, `${t.w5Garment}: ${gLabel}${j.notes ? " — " + j.notes : ""}`,
    `${t.w1Name}: ${j.name} (${j.phone})`, `${t.w5Handover}: ${j.handover === "dropoff" ? t.w1Drop : t.w1Collect}`,
    j.tailorMeasures ? t.w5Tailor : (Object.entries(j.measurements) as [string, string][]).map(([k, v]) => `${t.m[k as keyof typeof t.m]}: ${v}"`).join(", "),
    `${t.w5Pay}: ${j.payMethod === "cash" ? t.w5Cash : t.w5Transfer}${j.payNow ? ` (${money(j.payNow)})` : ""}`,
    `${t.w5Delivery}: ${j.delivery === "pickup" ? t.w4Pickup : t.w4Deliver + (j.address ? " — " + j.address : "")}`,
    `${t.w5Total}: ${money(j.total)}`,
  ].filter(Boolean).join("\n");

  if (done) {
    return (
      <div className="tp wz" role="dialog" aria-modal="true">
        <div className="tp-body wz-done">
          <div className="wz-ok"><Check size={34} /></div>
          <h1>{t.w5Success}</h1>
          <p className="pm-desc">{t.w5Next}</p>
          <div className="wz-ref"><small>{t.w5Ref}</small><strong>{done.id}</strong></div>
          <button className="ad-chat full" onClick={onChat}><Send size={17} /> {t.tpChat}</button>
          <button className="primary-btn full" onClick={onClose}>{t.wDone}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="tp wz" role="dialog" aria-modal="true">
      <div className="tp-bar"><button className="tp-back" onClick={() => (step === 0 ? onBack() : setStep(step - 1))}>← {step === 0 ? t.tpBack : t.wBack}</button><strong>{t.wTitle.replace("{name}", tailor.name)}</strong></div>
      <div className="tp-body">
        <ol className="wz-steps">{t.wSteps.map((s, i) => <li key={s} className={i === step ? "on" : i < step ? "done" : ""}><b>{i < step ? "✓" : i + 1}</b><span>{s}</span></li>)}</ol>

        {step === 0 && (
          <div className="wz-pane">
            <h2>{t.w1H}</h2>
            <label>{t.w1Garment}
              <select value={d.garment} onChange={e => set({ garment: e.target.value })}>{GARMENTS.map((g, i) => <option key={g} value={g}>{garmentLabels[i]} — {money(tailor.prices[g] ?? 0)}</option>)}</select>
            </label>
            <label>{t.w1Notes}<textarea value={d.notes} onChange={e => set({ notes: e.target.value })} /></label>
            <div className="two"><label>{t.w1Name}<input value={d.name} onChange={e => set({ name: e.target.value })} /></label><label>{t.w1Phone}<input inputMode="tel" value={d.phone} onChange={e => set({ phone: e.target.value })} placeholder="+234..." /></label></div>
            <div className="wz-label">{t.w1Hand}</div>
            <div className="wz-opts">
              <button type="button" className={d.handover === "dropoff" ? "opt on" : "opt"} onClick={() => set({ handover: "dropoff" })}>{t.w1Drop}</button>
              <button type="button" className={d.handover === "collect" ? "opt on" : "opt"} onClick={() => set({ handover: "collect" })}>{t.w1Collect}</button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="wz-pane">
            <h2>{t.w2H}</h2>
            <p className="pm-desc">{t.w2Hint}</p>
            <label className="wz-check"><input type="checkbox" checked={d.tailorMeasures} onChange={e => set({ tailorMeasures: e.target.checked })} /> {t.w2Self}</label>
            {!d.tailorMeasures && (
              <div className="wz-meas">
                {MEAS.map(k => <label key={k}>{t.m[k]}<input inputMode="decimal" placeholder="0" value={d.meas[k] ?? ""} onChange={e => set({ meas: { ...d.meas, [k]: e.target.value } })} /></label>)}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="wz-pane">
            <h2>{t.w3H}</h2>
            <div className="wz-sum"><span>{t.w3Price}</span><strong>{money(price)}</strong></div>
            <div className="wz-label">{t.w3Method}</div>
            <div className="wz-opts col">
              <button type="button" className={d.payMethod === "transfer" ? "opt on" : "opt"} onClick={() => set({ payMethod: "transfer" })}>{t.w3Transfer}</button>
              {tp.cashOk && <button type="button" className={d.payMethod === "cash" ? "opt on" : "opt"} onClick={() => set({ payMethod: "cash" })}>{t.w3Cash}</button>}
              <button type="button" className="opt" disabled>{t.w3Online}</button>
            </div>
            {d.payMethod === "transfer" && (
              <>
                <div className="wz-label">{t.w3Plan}</div>
                <div className="wz-opts">
                  <button type="button" className={d.payPlan === "deposit" ? "opt on" : "opt"} onClick={() => set({ payPlan: "deposit" })}>{t.w3Deposit.replace("{pct}", String(tp.depositPct))} · {money(depAmt)}</button>
                  <button type="button" className={d.payPlan === "full" ? "opt on" : "opt"} onClick={() => set({ payPlan: "full" })}>{t.w3Full} · {money(price)}</button>
                </div>
                <div className="wz-bank">
                  <p>{t.w3TransferNote}</p>
                  {hasBank ? <><div><small>{t.w3Bank}</small><strong>{tp.bankName}</strong></div><div><small>{t.w3AccName}</small><strong>{tp.accountName}</strong></div><div><small>{t.w3AccNo}</small><strong>{tp.accountNumber}</strong></div></> : <em>{t.w3NoBank}</em>}
                </div>
              </>
            )}
            <div className="wz-sum big"><span>{t.w3Now}</span><strong>{money(payNow)}</strong></div>
          </div>
        )}

        {step === 3 && (
          <div className="wz-pane">
            <h2>{t.w4H}</h2>
            <div className="wz-opts col">
              <button type="button" className={d.delivery === "pickup" ? "opt on" : "opt"} onClick={() => set({ delivery: "pickup" })}>{t.w4Pickup}</button>
              <button type="button" className={d.delivery === "delivery" ? "opt on" : "opt"} onClick={() => set({ delivery: "delivery" })}>{t.w4Deliver} (+{money(settings.deliveryFee)})</button>
            </div>
            {d.delivery === "pickup"
              ? <p className="pm-desc"><MapPin size={14} /> {t.w4PickupNote} <b>{tailor.address || tailor.city}</b></p>
              : <label>{t.w4Address}<textarea value={d.address} onChange={e => set({ address: e.target.value })} /></label>}
          </div>
        )}

        {step === 4 && (
          <div className="wz-pane">
            <h2>{t.w5H}</h2>
            <dl className="wz-review">
              <div><dt>{t.w5Garment}</dt><dd>{gLabel}{d.notes ? " — " + d.notes : ""}</dd></div>
              <div><dt>{t.w1Name}</dt><dd>{d.name} · {d.phone}</dd></div>
              <div><dt>{t.w5Handover}</dt><dd>{d.handover === "dropoff" ? t.w1Drop : t.w1Collect}</dd></div>
              <div><dt>{t.w5Meas}</dt><dd>{d.tailorMeasures ? t.w5Tailor : (Object.entries(d.meas) as [string, string][]).filter(([, v]) => v.trim()).map(([k, v]) => `${t.m[k as keyof typeof t.m]} ${v}"`).join(" · ") || "—"}</dd></div>
              <div><dt>{t.w5Pay}</dt><dd>{d.payMethod === "cash" ? t.w5Cash : t.w5Transfer}{payNow ? ` · ${money(payNow)}` : ""}</dd></div>
              <div><dt>{t.w5Delivery}</dt><dd>{d.delivery === "pickup" ? t.w4Pickup : `${t.w4Deliver}: ${d.address}`}</dd></div>
              <div><dt>{t.w3Price}</dt><dd>{money(price)}</dd></div>
              {fee > 0 && <div><dt>{t.w4Fee}</dt><dd>{money(fee)}</dd></div>}
              <div className="tot"><dt>{t.w5Total}</dt><dd>{money(total)}</dd></div>
            </dl>
          </div>
        )}

        {err && <div className="ad-err wz-err">{err}</div>}
        <div className="wz-nav">
          {step < 4 ? <button className="primary-btn full" onClick={next}>{t.wNext} <ArrowRight size={16} /></button> : <button className="primary-btn full" onClick={confirm}>{t.wConfirm} <Check size={16} /></button>}
        </div>
      </div>
    </div>
  );
}
