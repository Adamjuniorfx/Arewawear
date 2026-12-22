"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { dict } from "./i18n";
import { cloudSnapshot, cloudSignOut } from "./cloud";
import { cloudUnlockPin, signInWithEmail, type PinLogin } from "./auth";
import { LOCK_AFTER_MS, SIGNOUT_EVT, pinForget, pinLockApp, pinLockedNow, pinName, pinResave, pinSaved, pinSetupDueNow, pinSetupLabel, pinSetupRequest, pinVersionNow, subscribePin } from "./pin";
import { PinPad, PinSetup } from "./pin-ui";

type T = (typeof dict)["en"];

function readLang(): "en" | "ha" {
  try { return localStorage.getItem("arewawear-lang") === "ha" ? "ha" : "en"; } catch { return "en"; }
}

/**
 * Mounted once in the root layout. Shows, in turn:
 * - the lock screen when the app opens, or comes back after a while, and a PIN is set;
 * - the PIN setup offered after an email sign-in;
 * - the sign-out choice: keep or remove the PIN on this phone.
 */
export function PinGate() {
  useSyncExternalStore(subscribePin, pinVersionNow, () => 0);
  const t: T = dict[readLang()];
  const [signingOut, setSigningOut] = useState(false);
  // The lock is only known in the browser, so draw nothing on the server and on the first client render.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // Lock when the app comes back after being in the background for LOCK_AFTER_MS.
  useEffect(() => {
    let hiddenAt = 0;
    const onVisible = () => {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt >= LOCK_AFTER_MS) pinLockApp();
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // Sign-out from the profile: ask about the PIN first, if one is set.
  useEffect(() => {
    const ask = () => { if (cloudSnapshot() && pinSaved()) setSigningOut(true); else cloudSignOut(); };
    window.addEventListener(SIGNOUT_EVT, ask);
    return () => window.removeEventListener(SIGNOUT_EVT, ask);
  }, []);

  if (!mounted) return null;
  if (pinLockedNow()) return <LockScreen t={t} />;
  if (pinSetupDueNow()) return <SetupModal t={t} />;
  if (signingOut) return <SignOutSheet t={t} done={() => setSigningOut(false)} />;
  return null;
}

/** The app is locked: enter the PIN, or sign in with email and password. */
function LockScreen({ t }: { t: T }) {
  const [forgot, setForgot] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pinKey, setPinKey] = useState(0);
  const [ident, setIdent] = useState("");
  const [pass, setPass] = useState("");
  const usePin = pinSaved() && !forgot;

  async function unlock(pin: string) {
    setBusy(true); setErr("");
    let r: PinLogin;
    try { r = await cloudUnlockPin(pin); } catch { r = { ok: false, err: "pinoffline" }; }
    setBusy(false);
    if (r.ok) return; // the lock closes by itself
    if (r.err === "pinwrong") { setErr(t.pinWrong.replace("{n}", String(r.left ?? 0))); setPinKey(k => k + 1); return; }
    if (r.err === "pinoffline") { setErr(t.pinOffline); setPinKey(k => k + 1); return; }
    setErr(r.err === "pinlocked" ? t.pinLocked : t.pinExpired);
    setForgot(true);
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    let ok = false; let why = "login";
    // This form is only shown for "Forgot PIN" (or when no PIN is saved), so the sign-in sets a new PIN.
    try { const r = await signInWithEmail(ident, pass, { newPin: true }); ok = r.ok; if (!r.ok) why = r.err; } catch {}
    setBusy(false);
    if (!ok) setErr(why === "confirm" ? t.auErrConfirm : t.auErrLogin);
  }

  return (
    <div className="pin-lock" role="dialog" aria-modal="true">
      <div className="pin-login">
        {usePin ? (
          <>
            <h2>{t.pinTitle}</h2>
            <p className="au-note">{t.pinSub.replace("{name}", pinName() || "")}</p>
            <PinPad key={pinKey} onComplete={unlock} busy={busy} />
            {busy && <p className="au-note">{t.veBusy}</p>}
            {err && <div className="au-err">{err}</div>}
            <button type="button" className="outline-btn" disabled={busy} onClick={() => { setForgot(true); setErr(""); }}>{t.pinForgot}</button>
          </>
        ) : (
          <form className="pin-form" onSubmit={signIn}>
            <h2>{t.pinLockEmailTitle}</h2>
            <p className="au-note">{t.pinLockEmailSub}</p>
            <label>{t.auIdent}<input autoCapitalize="off" autoCorrect="off" value={ident} onChange={e => { setIdent(e.target.value); setErr(""); }} /></label>
            <label>{t.auPass}<input type="password" autoComplete="current-password" value={pass} onChange={e => { setPass(e.target.value); setErr(""); }} /></label>
            {err && <div className="au-err">{err}</div>}
            <button className="primary-btn" disabled={busy}>{t.auSignIn}</button>
            {busy && <p className="au-note">{t.veBusy}</p>}
            {pinSaved() && <button type="button" className="outline-btn" disabled={busy} onClick={() => { setForgot(false); setErr(""); }}>{t.pinBackToPin}</button>}
          </form>
        )}
      </div>
    </div>
  );
}

/** Offered after an email sign-in. Skippable; the profile has the same setup. */
function SetupModal({ t }: { t: T }) {
  return (
    <div className="modal-backdrop chat-bd pin-bd">
      <div className="au pin-sheet" onClick={e => e.stopPropagation()}>
        <div className="au-body pin-body">
          <PinSetup t={t} label={pinSetupLabel()} onDone={() => pinSetupRequest(false)} onSkip={() => pinSetupRequest(false)} />
        </div>
      </div>
    </div>
  );
}

/** Sign out: keep the PIN on this phone, or remove it. */
function SignOutSheet({ t, done }: { t: T; done: () => void }) {
  const [busy, setBusy] = useState(false);

  async function keep() {
    setBusy(true);
    const snap = cloudSnapshot();
    if (snap) await pinResave({ rt: snap.refresh_token, email: snap.email, label: pinName() || snap.email }).catch(() => false);
    await cloudSignOut();
    done();
  }
  function remove() {
    pinForget();
    cloudSignOut();
    done();
  }

  return (
    <div className="modal-backdrop chat-bd pin-bd" onClick={busy ? undefined : done}>
      <div className="au pin-sheet" onClick={e => e.stopPropagation()}>
        <div className="au-h">
          <strong>{t.soTitle}</strong>
          <button onClick={done} disabled={busy} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="au-body pin-body">
          <div className="pin-login">
            <h2>{t.soKeepTitle}</h2>
            <p className="au-note">{t.soKeepSub}</p>
            <button className="primary-btn" disabled={busy} onClick={keep}>{t.soKeep}</button>
            <button className="outline-btn" disabled={busy} onClick={remove}>{t.soRemove}</button>
            <button className="au-back pin-cancel" disabled={busy} onClick={done}>{t.soCancel}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
