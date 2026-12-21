"use client";

import { useState, type ReactNode } from "react";
import { X, ShoppingBag, Store, Scissors, ArrowRight, Phone } from "lucide-react";
import { dict } from "./i18n";
import { COUNTRIES, NG_STATES, ROLES, type Account, type AuthErr, type PinLogin, type Role, useAuthUser } from "./auth";
import { PinCard, PinPad } from "./pin-ui";
import { VerifyPanel } from "./verify";
import { cloudEnabled } from "./cloud";
import type { Settings } from "./store";

type T = (typeof dict)["en"];
type Auth = ReturnType<typeof useAuthUser>;
export type AuthMode = "signin" | "signup" | "profile";

const ICON = { buyer: ShoppingBag, seller: Store, tailor: Scissors };

// One collapsible section of the profile. Only one section is open at a time.
function Sec({ id, title, open, setOpen, children }: { id: string; title: string; open: string; setOpen: (id: string) => void; children: ReactNode }) {
  const on = open === id;
  return (
    <div className="pf-sec">
      <button type="button" className="pf-head" aria-expanded={on} onClick={() => setOpen(on ? "" : id)}>
        <span>{title}</span>
        <ArrowRight size={18} />
      </button>
      {on && <div className="pf-body">{children}</div>}
    </div>
  );
}

export function AuthSheet({ t, auth, mode: start, presetRole, settings, supportPhone, onClose, onOpenShop }: { t: T; auth: Auth; mode: AuthMode; presetRole?: Role; settings: Settings; supportPhone: string; onClose: () => void; onOpenShop: (role: Role) => void }) {
  const [mode, setMode] = useState<AuthMode>(auth.account ? "profile" : start === "profile" ? "signin" : start);
  const [step, setStep] = useState(presetRole ? 1 : 0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState<Account | null>(null);
  const [ident, setIdent] = useState("");
  const [pass, setPass] = useState("");
  const [usePass, setUsePass] = useState(false); // on the Android app: show email and password instead of the PIN pad
  const [pinPad, setPinPad] = useState(0);       // changing this clears the PIN pad
  const [f, setF] = useState({ role: (presetRole ?? "") as Role | "", email: "", phone: "", username: "", dob: "", address: "", country: "Nigeria", state: "", city: "", password: "" });
  const [openSec, setOpenSec] = useState("account"); // which profile section is open
  const set = (p: Partial<typeof f>) => { setF(x => ({ ...x, ...p })); setErr(""); };
  const msg: Record<AuthErr, string> = { role: t.auErrRole, email: t.auErrEmail, phone: t.auErrPhone, user: t.auErrUser, dob: t.auErrDob, addr: t.auErrAddr, country: t.auErrCountry, state: t.auErrState, city: t.auErrCity, pass: t.auErrPass, taken: t.auErrTaken, login: t.auErrLogin, confirm: t.auErrConfirm };
  const roleName = (r: Role) => ({ buyer: t.auBuyer, seller: t.auSeller, tailor: t.auTailor })[r];
  const roleDesc = (r: Role) => ({ buyer: t.auBuyerD, seller: t.auSellerD, tailor: t.auTailorD })[r];
  const today = new Date().toISOString().slice(0, 10);

  async function doLogin(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const r = await auth.login(ident, pass); setBusy(false);
    if (!r.ok) { setErr(msg[r.err]); return; }
    if (r.account.role !== "buyer") onOpenShop(r.account.role); else onClose();
  }
  async function doPin(pin: string) {
    setBusy(true); setErr("");
    let r: PinLogin;
    try { r = await auth.unlockPin(pin); } catch { r = { ok: false, err: "pinoffline" }; }
    setBusy(false);
    if (r.ok) { if (r.account.role !== "buyer") onOpenShop(r.account.role); else onClose(); return; }
    if (r.err === "pinwrong") { setErr(t.pinWrong.replace("{n}", String(r.left ?? 0))); setPinPad(k => k + 1); return; }
    if (r.err === "pinoffline") { setErr(t.pinOffline); setPinPad(k => k + 1); return; } // keep the saved PIN; try again when online
    setErr(r.err === "pinlocked" ? t.pinLocked : t.pinExpired);
    setUsePass(true);
  }
  async function doSignup(e: React.FormEvent) {
    e.preventDefault(); if (!f.role) { setErr(msg.role); return; }
    setBusy(true);
    const r = await auth.register({ ...f, role: f.role });
    setBusy(false);
    if (r.ok) setWelcome(r.account); else setErr(msg[r.err]);
  }

  return (
    <div className="modal-backdrop chat-bd" onClick={onClose}>
      <div className="au" onClick={e => e.stopPropagation()}>
        <div className="au-h">
          <strong>{mode === "profile" ? t.auProfile : mode === "signin" ? t.auSignIn : t.auCreate}</strong>
          <button onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>

        <div className="au-body">
          {welcome ? (
            <div className="au-done">
              <div className="au-check">✓</div>
              <h2>{t.auJoined.replace("{name}", welcome.username)}</h2>
              <p>{welcome.role === "buyer" ? t.auDoneBuyer : welcome.role === "tailor" ? t.auDoneTailor : welcome.role === "seller" ? t.auDoneSeller : t.auDonePro}</p>
              {welcome.role !== "buyer"
                ? <button className="primary-btn" onClick={() => onOpenShop(welcome.role)}>{welcome.role === "seller" ? t.auOpenStore : t.auOpenShop} <ArrowRight size={17} /></button>
                : <button className="primary-btn" onClick={onClose}>{t.auStart} <ArrowRight size={17} /></button>}
            </div>
          ) : mode === "profile" && auth.account ? (
            <div className="au-profile">
              <div className="au-avatar">{auth.account.username.slice(0, 2).toUpperCase()}</div>
              <h2>{t.auHi.replace("{name}", auth.account.username)}</h2>
              <span className="au-role">{roleName(auth.account.role)}</span>
              <Sec id="account" title={t.pfAccount} open={openSec} setOpen={setOpenSec}>
              <dl className="wz-review">
                {([[t.auEmail, auth.account.email], [t.auPhone, auth.account.phone], [t.auDob, auth.account.dob], [t.auAddr, auth.account.address], [t.auCity, auth.account.city ?? "—"], [t.auState, auth.account.state ?? "—"], [t.auCountry, auth.account.country]] as [string, string][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              {auth.account.role !== "buyer" && <button className="primary-btn" onClick={() => onOpenShop(auth.account!.role)}>{auth.account.role === "seller" ? t.auOpenStore : t.auOpenShop} <ArrowRight size={17} /></button>}
              {!cloudEnabled && <p className="au-note">{t.auLocalNote}</p>}
              <button className="outline-btn" onClick={() => { auth.logout(); onClose(); }}>{t.auSignOut}</button>
              </Sec>
              <Sec id="security" title={t.pfSecurity} open={openSec} setOpen={setOpenSec}>
                <PinCard t={t} label={auth.account.username} />
              </Sec>
              <Sec id="payment" title={t.pfPayment} open={openSec} setOpen={setOpenSec}>
                <p className="au-note">{t.pfPayIntro}</p>
                {settings.bankName && settings.accountNumber ? (
                  <div className="wz-bank">
                    <div><small>{t.coBank}</small><strong>{settings.bankName}</strong></div>
                    <div><small>{t.coAccName}</small><strong>{settings.accountName}</strong></div>
                    <div><small>{t.coAccNo}</small><strong>{settings.accountNumber}</strong></div>
                  </div>
                ) : <p className="au-note">{t.coNoBank}</p>}
                <p className="au-note">{t.coPayCash}</p>
              </Sec>
              <Sec id="verify" title={t.pfVerify} open={openSec} setOpen={setOpenSec}>
                <VerifyPanel t={t} account={auth.account} />
              </Sec>
              <Sec id="support" title={t.pfSupport} open={openSec} setOpen={setOpenSec}>
                <p className="au-note">{t.supportLine} +{supportPhone}</p>
                <a className="outline-btn full" href={`tel:+${supportPhone}`}><Phone size={17} /> {t.callSupport}</a>
              </Sec>
              <Sec id="notify" title={t.pfNotify} open={openSec} setOpen={setOpenSec}>
                <p className="au-note">{t.pfNotifyText}</p>
              </Sec>
              <Sec id="privacy" title={t.pfPrivacy} open={openSec} setOpen={setOpenSec}>
                <p className="au-note">{t.pfPrivacyText}</p>
              </Sec>
              <Sec id="faq" title={t.pfFaq} open={openSec} setOpen={setOpenSec}>
                {t.pfFaqItems.map(([q, a]) => <div className="pf-faq" key={q}><strong>{q}</strong><p>{a}</p></div>)}
              </Sec>
            </div>
          ) : mode === "signin" && auth.pinName && !usePass ? (
            <div className="wz-pane pin-login">
              <h2>{t.pinTitle}</h2>
              <p className="au-note">{t.pinSub.replace("{name}", auth.pinName)}</p>
              <PinPad key={pinPad} onComplete={doPin} busy={busy} />
              {busy && <p className="au-note">{t.veBusy}</p>}
              {err && <div className="au-err">{err}</div>}
              <button type="button" className="outline-btn" disabled={busy} onClick={() => { setUsePass(true); setErr(""); }}>{t.pinForgot}</button>
            </div>
          ) : mode === "signin" ? (
            <form className="wz-pane" onSubmit={doLogin}>
              <h2>{t.auWelcome}</h2>
              <label>{t.auIdent}<input autoFocus autoCapitalize="off" autoCorrect="off" value={ident} onChange={e => { setIdent(e.target.value); setErr(""); }} /></label>
              <label>{t.auPass}<input type="password" autoComplete="current-password" value={pass} onChange={e => { setPass(e.target.value); setErr(""); }} /></label>
              {err && <div className="au-err">{err}</div>}
              <button className="primary-btn" disabled={busy}>{t.auSignIn}</button>
              <p className="au-switch">{t.auNone} <button type="button" onClick={() => { setMode("signup"); setErr(""); }}>{t.auCreate}</button></p>
            </form>
          ) : step === 0 ? (
            <div className="wz-pane">
              <h2>{t.auWho}</h2>
              <div className="wz-opts col">
                {ROLES.map(r => { const I = ICON[r]; return (
                  <button key={r} type="button" className={"opt au-role-card" + (f.role === r ? " on" : "")} onClick={() => { set({ role: r }); setStep(1); }}>
                    <I size={22} /><span><b>{roleName(r)}</b><small>{roleDesc(r)}</small></span>
                  </button>); })}
              </div>
              <p className="au-switch">{t.auHave} <button type="button" onClick={() => { setMode("signin"); setErr(""); }}>{t.auSignIn}</button></p>
            </div>
          ) : (
            <form className="wz-pane" onSubmit={doSignup}>
              <button type="button" className="au-back" onClick={() => setStep(0)}>← {t.auBack}</button>
              <h2>{f.role ? roleName(f.role) : ""}</h2>
              <label>{t.auUser}<input autoCapitalize="off" autoCorrect="off" autoComplete="username" value={f.username} onChange={e => set({ username: e.target.value })} placeholder="e.g. musa_kano" /></label>
              <label>{t.auEmail}<input type="email" autoCapitalize="off" autoComplete="email" value={f.email} onChange={e => set({ email: e.target.value })} /></label>
              <label>{t.auPhone}<input type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={e => set({ phone: e.target.value })} placeholder="0803 000 0000" /></label>
              <label>{t.auDob}<input type="date" max={today} value={f.dob} onChange={e => set({ dob: e.target.value })} /></label>
              <label>{t.auCountry}<input list="au-countries" value={f.country} onChange={e => set({ country: e.target.value, state: e.target.value === "Nigeria" || f.country === "Nigeria" ? "" : f.state })} /></label>
              <datalist id="au-countries">{COUNTRIES.map(c => <option key={c} value={c} />)}</datalist>
              <div className="two">
                <label>{t.auState}
                  {f.country.trim().toLowerCase() === "nigeria"
                    ? <select value={f.state} onChange={e => set({ state: e.target.value })}><option value="">{t.auPick}</option>{NG_STATES.map(s => <option key={s} value={s}>{s}</option>)}</select>
                    : <input value={f.state} onChange={e => set({ state: e.target.value })} />}
                </label>
                <label>{t.auCity}<input autoComplete="address-level2" value={f.city} onChange={e => set({ city: e.target.value })} placeholder="e.g. Sabon Gari" /></label>
              </div>
              <label>{t.auAddr}<textarea rows={2} autoComplete="street-address" value={f.address} onChange={e => set({ address: e.target.value })} placeholder={t.auAddrHint} /></label>
              <label>{t.auPassNew}<input type="password" autoComplete="new-password" value={f.password} onChange={e => set({ password: e.target.value })} /></label>
              {err && <div className="au-err">{err}</div>}
              <button className="primary-btn" disabled={busy}>{t.auSubmit}</button>
              <p className="au-switch">{t.auHave} <button type="button" onClick={() => { setMode("signin"); setErr(""); }}>{t.auSignIn}</button></p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
