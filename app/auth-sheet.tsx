"use client";

import { useState, type ReactNode } from "react";
import { X, ShoppingBag, Store, Scissors, ArrowRight, Phone } from "lucide-react";
import { dict } from "./i18n";
import { COUNTRIES, NG_STATES, ROLES, deleteOwnAccount, requestPasswordReset, tidyDetails, type Account, type AuthErr, type Details, type PayDetails, type Role, useAuthUser } from "./auth";
import { PinCard } from "./pin-ui";
import { VerifyPanel } from "./verify";
import { PayAccountCard, type PayLabels } from "./pay-account";
import { cloudEnabled, cloudSetPassword } from "./cloud";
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

export function AuthSheet({ t, auth, mode: start, presetRole, startForgot, settings, supportPhone, payDetails, onSavePay, onClose, onOpenShop }: { t: T; auth: Auth; mode: AuthMode; presetRole?: Role; startForgot?: boolean; settings: Settings; supportPhone: string; payDetails: PayDetails | null; onSavePay: (pay: PayDetails) => Promise<string | null>; onClose: () => void; onOpenShop: (role: Role) => void }) {
  const [mode, setMode] = useState<AuthMode>(auth.account ? "profile" : start === "profile" ? "signin" : start);
  const [step, setStep] = useState(presetRole ? 1 : 0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState<Account | null>(null);
  const [ident, setIdent] = useState("");
  const [pass, setPass] = useState("");
  const [forgot, setForgot] = useState(!!startForgot); // the "forgot password" step of sign-in
  const [sent, setSent] = useState(false);
  const [f, setF] = useState({ role: (presetRole ?? "") as Role | "", email: "", phone: "", username: "", dob: "", address: "", country: "Nigeria", state: "", city: "", password: "" });
  const [openSec, setOpenSec] = useState("account"); // which profile section is open
  // profile details, edited in place; `shown` keeps the values just saved until this sheet closes
  const [editing, setEditing] = useState(false);
  const [det, setDet] = useState({ phone: "", dob: "", address: "", country: "Nigeria", state: "", city: "" });
  const [shown, setShown] = useState<Details | null>(null);
  const [detBusy, setDetBusy] = useState(false);
  const [detErr, setDetErr] = useState("");
  const [detOk, setDetOk] = useState(false);
  const [delAsk, setDelAsk] = useState(false); // second step of "Delete my account": the warning and the confirm button
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState("");
  const [deleted, setDeleted] = useState(false);
  const set = (p: Partial<typeof f>) => { setF(x => ({ ...x, ...p })); setErr(""); };
  const setDetField = (p: Partial<typeof det>) => { setDet(x => ({ ...x, ...p })); setDetErr(""); };
  // the profile as it is shown: the account, with the details just saved over it
  const view: Account | null = auth.account ? { ...auth.account, ...(shown ?? {}) } : null;
  const msg: Record<AuthErr, string> = { role: t.auErrRole, email: t.auErrEmail, phone: t.auErrPhone, user: t.auErrUser, dob: t.auErrDob, addr: t.auErrAddr, country: t.auErrCountry, state: t.auErrState, city: t.auErrCity, pass: t.auErrPass, taken: t.auErrTaken, login: t.auErrLogin, confirm: t.auErrConfirm };
  const roleName = (r: Role) => ({ buyer: t.auBuyer, seller: t.auSeller, tailor: t.auTailor })[r];
  const roleDesc = (r: Role) => ({ buyer: t.auBuyerD, seller: t.auSellerD, tailor: t.auTailorD })[r];
  const today = new Date().toISOString().slice(0, 10);
  const payLabels: PayLabels = { title: t.pfYourPay, none: t.pfPayNone, add: t.pfPayAdd, edit: t.pfPayEdit, save: t.pfPaySave, saving: t.pfPaySaving, cancel: t.pfPayCancel, saved: t.pfPaySaved, fail: t.pfPayFail, partial: t.pfPayPartial, noShop: t.pfPayNoShop, bank: t.coBank, accName: t.coAccName, accNo: t.coAccNo };

  async function doLogin(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const r = await auth.login(ident, pass); setBusy(false);
    if (!r.ok) { setErr(msg[r.err]); return; }
    if (r.account.role !== "buyer") onOpenShop(r.account.role); else onClose();
  }
  async function doSignup(e: React.FormEvent) {
    e.preventDefault(); if (!f.role) { setErr(msg.role); return; }
    setBusy(true);
    const r = await auth.register({ ...f, role: f.role });
    setBusy(false);
    if (r.ok) setWelcome(r.account); else setErr(msg[r.err]);
  }
  async function doForgot(e: React.FormEvent) {
    e.preventDefault();
    if (ident.trim().length < 3) { setErr(t.auForgotNeed); return; }
    setBusy(true);
    const r = await requestPasswordReset(ident);
    setBusy(false);
    if (r === "sent") setSent(true); else setErr(t.auForgotFail);
  }
  function startEditing() {
    const a = auth.account; if (!a) return;
    // a Nigerian number is shown the way people type it (0803…); it is saved in the one stored form
    const p = a.phone || "";
    setDet({ phone: p.startsWith("234") && p.length === 13 ? "0" + p.slice(3) : p, dob: a.dob, address: a.address, country: a.country, state: a.state ?? "", city: a.city ?? "" });
    setDetErr(""); setDetOk(false); setEditing(true);
  }
  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    const a = auth.account; if (!a) return;
    setDetBusy(true); setDetErr(""); setDetOk(false);
    const r = await auth.saveDetails(a, det);
    setDetBusy(false);
    if (r === null) { setShown(tidyDetails(det)); setEditing(false); setDetOk(true); }
    else setDetErr(r === "fail" ? t.pfDetailsFail : msg[r]);
  }
  async function doDelete() {
    const a = auth.account; if (!a) return;
    setDelBusy(true); setDelErr("");
    // without the cloud, the account only lives on this phone
    if (!cloudEnabled) { auth.remove(a.id); setDelBusy(false); setDeleted(true); return; }
    const r = await deleteOwnAccount();
    setDelBusy(false);
    if (r === "done") setDeleted(true); else setDelErr(r === "open" ? t.pfDeleteOpen : t.pfDeleteFail);
  }

  return (
    <div className="modal-backdrop chat-bd" onClick={onClose}>
      <div className="au" onClick={e => e.stopPropagation()}>
        <div className="au-h">
          <strong>{mode === "profile" ? t.auProfile : mode === "signin" ? t.auSignIn : t.auCreate}</strong>
          <button onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>

        <div className="au-body">
          {deleted ? (
            <div className="au-done">
              <div className="au-check">✓</div>
              <h2>{t.pfDeletedTitle}</h2>
              <p>{t.pfDeletedText}</p>
              <button className="primary-btn" onClick={onClose}>{t.pfDeleteClose}</button>
            </div>
          ) : welcome ? (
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
              {editing ? (
                <form className="wz-pane" onSubmit={saveDetails}>
                  <p className="au-note">{t.pfDetailsNote}</p>
                  <label>{t.auPhone}<input type="tel" inputMode="tel" autoComplete="tel" value={det.phone} onChange={e => setDetField({ phone: e.target.value })} /></label>
                  <label>{t.auDob}<input type="date" max={today} value={det.dob} onChange={e => setDetField({ dob: e.target.value })} /></label>
                  <label>{t.auCountry}<input list="au-countries" value={det.country} onChange={e => setDetField({ country: e.target.value, state: e.target.value === "Nigeria" || det.country === "Nigeria" ? "" : det.state })} /></label>
                  <datalist id="au-countries">{COUNTRIES.map(c => <option key={c} value={c} />)}</datalist>
                  <div className="two">
                    <label>{t.auState}
                      {det.country.trim().toLowerCase() === "nigeria"
                        ? <select value={det.state} onChange={e => setDetField({ state: e.target.value })}><option value="">{t.auPick}</option>{NG_STATES.map(s => <option key={s} value={s}>{s}</option>)}</select>
                        : <input value={det.state} onChange={e => setDetField({ state: e.target.value })} />}
                    </label>
                    <label>{t.auCity}<input autoComplete="address-level2" value={det.city} onChange={e => setDetField({ city: e.target.value })} /></label>
                  </div>
                  <label>{t.auAddr}<textarea rows={2} autoComplete="street-address" value={det.address} onChange={e => setDetField({ address: e.target.value })} placeholder={t.auAddrHint} /></label>
                  {detErr && <div className="au-err">{detErr}</div>}
                  <button className="primary-btn" disabled={detBusy}>{detBusy ? t.pfPaySaving : t.pfDetailsSave}</button>
                  <button type="button" className="outline-btn" disabled={detBusy} onClick={() => { setEditing(false); setDetErr(""); }}>{t.pfPayCancel}</button>
                </form>
              ) : (
                <>
                  <dl className="wz-review">
                    {([[t.auEmail, view!.email], [t.auPhone, view!.phone], [t.auDob, view!.dob], [t.auAddr, view!.address], [t.auCity, view!.city ?? "—"], [t.auState, view!.state ?? "—"], [t.auCountry, view!.country]] as [string, string][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                  </dl>
                  {detOk && <p className="au-note">{t.pfDetailsSaved}</p>}
                  <button className="outline-btn" onClick={startEditing}>{t.pfEdit}</button>
                </>
              )}
              {auth.account.role !== "buyer" && <button className="primary-btn" onClick={() => onOpenShop(auth.account!.role)}>{auth.account.role === "seller" ? t.auOpenStore : t.auOpenShop} <ArrowRight size={17} /></button>}
              {!cloudEnabled && <p className="au-note">{t.auLocalNote}</p>}
              <button className="outline-btn" onClick={() => { auth.logout(); onClose(); }}>{t.auSignOut}</button>
              </Sec>
              <Sec id="security" title={t.pfSecurity} open={openSec} setOpen={setOpenSec}>
                <PinCard t={t} label={auth.account.username} />
              </Sec>
              <Sec id="payment" title={t.pfPayment} open={openSec} setOpen={setOpenSec}>
                <PayAccountCard current={payDetails} onSave={onSavePay} L={payLabels} />
                <p className="au-note">{t.pfPayIntro}</p>
                <p className="au-note">{t.pfShopAcc}</p>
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
                <VerifyPanel t={t} account={view!} />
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
                <a className="outline-btn full" href="/privacy/">{t.pfPrivacyFull}</a>
              </Sec>
              <Sec id="faq" title={t.pfFaq} open={openSec} setOpen={setOpenSec}>
                {t.pfFaqItems.map(([q, a]) => <div className="pf-faq" key={q}><strong>{q}</strong><p>{a}</p></div>)}
              </Sec>
              <Sec id="delete" title={t.pfDelete} open={openSec} setOpen={setOpenSec}>
                <p className="au-note">{t.pfDeleteText}</p>
                {!delAsk ? (
                  <button className="outline-btn full del-ask" onClick={() => setDelAsk(true)}>{t.pfDeleteBtn}</button>
                ) : (
                  <>
                    <div className="au-err">{t.pfDeleteWarn}</div>
                    {delErr && <div className="au-err">{delErr}</div>}
                    <button className="primary-btn del-yes" disabled={delBusy} onClick={doDelete}>{delBusy ? t.veBusy : t.pfDeleteYes}</button>
                    <button className="outline-btn full" disabled={delBusy} onClick={() => { setDelAsk(false); setDelErr(""); }}>{t.pfPayCancel}</button>
                  </>
                )}
              </Sec>
            </div>
          ) : mode === "signin" && forgot ? (
            <form className="wz-pane" onSubmit={doForgot}>
              <button type="button" className="au-back" onClick={() => { setForgot(false); setSent(false); setErr(""); }}>← {t.auBack}</button>
              <h2>{t.auForgotTitle}</h2>
              {sent ? (
                <p className="au-note">{t.auForgotSent}</p>
              ) : (
                <>
                  <p className="au-note">{t.auForgotIntro}</p>
                  <label>{t.auIdent}<input autoFocus autoCapitalize="off" autoCorrect="off" value={ident} onChange={e => { setIdent(e.target.value); setErr(""); }} /></label>
                  {err && <div className="au-err">{err}</div>}
                  <button className="primary-btn" disabled={busy}>{t.auForgotSend}</button>
                  {busy && <p className="au-note">{t.veBusy}</p>}
                </>
              )}
            </form>
          ) : mode === "signin" ? (
            <form className="wz-pane" onSubmit={doLogin}>
              <h2>{t.auWelcome}</h2>
              <label>{t.auIdent}<input autoFocus autoCapitalize="off" autoCorrect="off" value={ident} onChange={e => { setIdent(e.target.value); setErr(""); }} /></label>
              <label>{t.auPass}<input type="password" autoComplete="current-password" value={pass} onChange={e => { setPass(e.target.value); setErr(""); }} /></label>
              {err && <div className="au-err">{err}</div>}
              <button className="primary-btn" disabled={busy}>{t.auSignIn}</button>
              {busy && <p className="au-note">{t.veBusy}</p>}
              {cloudEnabled && <p className="au-switch"><button type="button" onClick={() => { setForgot(true); setSent(false); setErr(""); }}>{t.auForgot}</button></p>}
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
              <p className="au-switch">{t.auHave} <button type="button" onClick={() => { setMode("signin"); setErr(""); setForgot(false); }}>{t.auSignIn}</button></p>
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
              <p className="au-switch">{t.auHave} <button type="button" onClick={() => { setMode("signin"); setErr(""); setForgot(false); }}>{t.auSignIn}</button></p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/** Choose a new password from a reset link. `token` is null when the link has expired or was already used. */
export function ResetSheet({ t, token, onDone, onNewLink, onClose }: { t: T; token: string | null; onDone: () => void; onNewLink: () => void; onClose: () => void }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (pw.length < 6) { setErr(t.auErrPass); return; }
    if (pw !== pw2) { setErr(t.auResetMismatch); return; }
    setBusy(true); setErr("");
    try { await cloudSetPassword(token, pw); setDone(true); }
    catch { setErr(t.auResetFail); }
    finally { setBusy(false); }
  }
  return (
    <div className="modal-backdrop chat-bd" onClick={onClose}>
      <div className="au" onClick={e => e.stopPropagation()}>
        <div className="au-h">
          <strong>{t.auResetTitle}</strong>
          <button onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="au-body">
          {!token ? (
            <div className="wz-pane">
              <p className="au-note">{t.auResetExpired}</p>
              <button className="primary-btn" onClick={onNewLink}>{t.auResetNewLink} <ArrowRight size={17} /></button>
            </div>
          ) : done ? (
            <div className="au-done">
              <div className="au-check">✓</div>
              <p>{t.auResetDone}</p>
              <button className="primary-btn" onClick={onDone}>{t.auSignIn} <ArrowRight size={17} /></button>
            </div>
          ) : (
            <form className="wz-pane" onSubmit={save}>
              <label>{t.auResetNew}<input type="password" autoComplete="new-password" value={pw} onChange={e => { setPw(e.target.value); setErr(""); }} /></label>
              <label>{t.auResetConfirm}<input type="password" autoComplete="new-password" value={pw2} onChange={e => { setPw2(e.target.value); setErr(""); }} /></label>
              {err && <div className="au-err">{err}</div>}
              <button className="primary-btn" disabled={busy}>{busy ? t.veBusy : t.auResetSave}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
