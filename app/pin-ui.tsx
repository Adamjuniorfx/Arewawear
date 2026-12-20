"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { dict } from "./i18n";
import { cloudSignOut, cloudSnapshot } from "./cloud";
import { SIGNOUT_EVT, pinCreate, pinForget, pinHeld, pinResave, pinSaved, pinUnlock, type PinPayload } from "./pin";

type T = (typeof dict)["en"];
type Step = "keep" | "enter" | "create" | "confirm";

/** The 4-digit pad. Calls onComplete once four digits are typed. Give it a new `key` to clear it. */
export function PinPad({ onComplete, busy }: { key?: number; onComplete: (pin: string) => void; busy?: boolean }) {
  const [v, setV] = useState("");
  const press = (d: string) => {
    if (busy || v.length >= 4) return;
    const next = v + d;
    setV(next);
    if (next.length === 4) onComplete(next);
  };
  const back = () => { if (!busy) setV(x => x.slice(0, -1)); };
  return (
    <div className="pin-pad">
      <div className="pin-dots" aria-hidden="true">
        {[0, 1, 2, 3].map(i => <span key={i} className={i < v.length ? "on" : ""} />)}
      </div>
      <div className="pin-keys">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(d => (
          <button type="button" key={d} onClick={() => press(d)} disabled={busy}>{d}</button>
        ))}
        <span />
        <button type="button" onClick={() => press("0")} disabled={busy}>0</button>
        <button type="button" onClick={back} disabled={busy} aria-label="Delete">⌫</button>
      </div>
    </div>
  );
}

function readLang(): "en" | "ha" {
  try { return localStorage.getItem("arewawear-lang") === "ha" ? "ha" : "en"; } catch { return "en"; }
}

/**
 * Opens when someone signs out on the Android app. Keeps the sign-in on this phone behind a PIN,
 * or signs out without saving it. Mounted once in the root layout.
 */
export function PinSignOut() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("keep");
  const [who, setWho] = useState("");
  const [first, setFirst] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pinKey, setPinKey] = useState(0);
  const [lang, setLang] = useState<"en" | "ha">("en");
  const t: T = dict[lang];

  useEffect(() => {
    const ask = (e: Event) => {
      if (!cloudSnapshot()) { cloudSignOut(); return; }
      setWho((e as CustomEvent<string>).detail || "");
      setLang(readLang());
      setFirst(""); setErr(""); setBusy(false); setPinKey(k => k + 1);
      setStep(pinSaved() ? (pinHeld() ? "keep" : "enter") : "create");
      setOpen(true);
    };
    window.addEventListener(SIGNOUT_EVT, ask);
    return () => window.removeEventListener(SIGNOUT_EVT, ask);
  }, []);

  // Read the current sign-in when it is needed, since the token can refresh while this is open.
  const payload = (): PinPayload | null => {
    const snap = cloudSnapshot();
    return snap ? { rt: snap.refresh_token, email: snap.email, label: who || snap.email } : null;
  };
  const again = () => { setErr(""); setPinKey(k => k + 1); };
  const finish = () => { setOpen(false); cloudSignOut(); };
  const failed = () => { setBusy(false); setErr(t.pinFail); again(); };

  async function keep() {
    setBusy(true);
    try {
      const p = payload();
      if (p) await pinResave(p);
      finish();
    } catch { failed(); }
  }
  async function enter(pin: string) {
    setBusy(true); setErr("");
    try {
      const r = await pinUnlock(pin);
      if (r.status === "wrong") { setErr(t.pinWrong.replace("{n}", String(r.left))); setBusy(false); again(); return; }
      if (r.status === "ok") { const p = payload(); if (p) await pinResave(p); }
      finish(); // re-saved, or the saved PIN is gone (locked after 5 wrong tries): sign out either way
    } catch { failed(); }
  }
  function createFirst(pin: string) { setFirst(pin); setErr(""); setStep("confirm"); again(); }
  async function createConfirm(pin: string) {
    if (pin !== first) { setErr(t.pinMismatch); setFirst(""); setStep("create"); again(); return; }
    setBusy(true);
    try {
      const p = payload();
      if (p) await pinCreate(first, p);
      finish();
    } catch { failed(); }
  }
  const startAgain = () => { setFirst(""); setStep("create"); setErr(""); again(); };
  const skip = () => { pinForget(); finish(); };
  const close = () => setOpen(false);

  if (!open) return null;
  return (
    <div className="modal-backdrop chat-bd pin-bd" onClick={busy ? undefined : close}>
      <div className="au pin-sheet" onClick={e => e.stopPropagation()}>
        <div className="au-h">
          <strong>{t.soTitle}</strong>
          <button onClick={close} disabled={busy} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="au-body pin-body">
          {step === "keep" && (
            <div className="pin-login">
              <h2>{t.soKeepTitle}</h2>
              <p className="au-note">{t.soKeepSub}</p>
              <button className="primary-btn" disabled={busy} onClick={keep}>{t.soKeep}</button>
              <button className="outline-btn" disabled={busy} onClick={skip}>{t.soRemove}</button>
            </div>
          )}
          {step === "enter" && (
            <div className="pin-login">
              <h2>{t.soEnterTitle}</h2>
              <p className="au-note">{t.soEnterSub}</p>
              <PinPad key={pinKey} onComplete={enter} busy={busy} />
              {busy && <p className="au-note">{t.veBusy}</p>}
              {err && <div className="au-err">{err}</div>}
              <button className="outline-btn" disabled={busy} onClick={skip}>{t.soSkip}</button>
            </div>
          )}
          {(step === "create" || step === "confirm") && (
            <div className="pin-login">
              <h2>{step === "create" ? t.pinCreateTitle : t.pinConfirmTitle}</h2>
              <p className="au-note">{step === "create" ? t.pinCreateSub : t.pinConfirmSub}</p>
              <PinPad key={pinKey} onComplete={step === "create" ? createFirst : createConfirm} busy={busy} />
              {busy && <p className="au-note">{t.veBusy}</p>}
              {err && <div className="au-err">{err}</div>}
              {step === "confirm" && <button className="outline-btn" disabled={busy} onClick={startAgain}>{t.pinStartAgain}</button>}
              <button className="outline-btn" disabled={busy} onClick={skip}>{t.soSkip}</button>
            </div>
          )}
          <button className="au-back pin-cancel" disabled={busy} onClick={close}>{t.soCancel}</button>
        </div>
      </div>
    </div>
  );
}
