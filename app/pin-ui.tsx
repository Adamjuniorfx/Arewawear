"use client";

import { useState, useSyncExternalStore } from "react";
import { dict } from "./i18n";
import { cloudSnapshot } from "./cloud";
import { pinAvailable, pinCreate, pinForget, pinSaved, pinSetupRequest, pinVersionNow, subscribePin } from "./pin";

type T = (typeof dict)["en"];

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

/** Set a PIN for this phone: type it, type it again, then save it. Used after the first sign-in and from the profile. */
export function PinSetup({ t, label, onDone, onSkip }: { t: T; label: string; onDone: () => void; onSkip?: () => void }) {
  const [first, setFirst] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pinKey, setPinKey] = useState(0);
  const again = () => { setErr(""); setPinKey(k => k + 1); };

  async function save(pin: string) {
    setBusy(true);
    try {
      const snap = cloudSnapshot();
      if (!snap) throw new Error("no sign-in");
      await pinCreate(pin, { rt: snap.refresh_token, email: snap.email, label: label || snap.email });
      onDone();
    } catch { setBusy(false); setErr(t.pinFail); again(); }
  }
  function typed(pin: string) {
    if (!first) { setFirst(pin); again(); return; }
    if (pin !== first) { setFirst(""); setErr(t.pinMismatch); again(); return; }
    save(pin);
  }

  return (
    <div className="pin-login">
      <h2>{first ? t.pinConfirmTitle : t.pinCreateTitle}</h2>
      <p className="au-note">{first ? t.pinConfirmSub : t.pinCreateSub}</p>
      <PinPad key={pinKey} onComplete={typed} busy={busy} />
      {busy && <p className="au-note">{t.veBusy}</p>}
      {err && <div className="au-err">{err}</div>}
      {first && <button type="button" className="outline-btn" disabled={busy} onClick={() => { setFirst(""); again(); }}>{t.pinStartAgain}</button>}
      {onSkip && <button type="button" className="outline-btn" disabled={busy} onClick={onSkip}>{t.pinSetupSkip}</button>}
    </div>
  );
}

/** Profile section: the PIN on this phone. Only on the Android app. */
export function PinCard({ t, label }: { t: T; label: string }) {
  useSyncExternalStore(subscribePin, pinVersionNow, () => 0);
  if (!pinAvailable()) return null;
  const on = pinSaved();
  return (
    <div className="pin-card">
      <strong>{t.pinCardTitle}</strong>
      <p className="au-note">{on ? t.pinCardOn : t.pinCardOff}</p>
      <button type="button" className="outline-btn" onClick={() => pinSetupRequest(true, label)}>{on ? t.pinChange : t.pinSetUp}</button>
      {on && <button type="button" className="outline-btn" onClick={() => pinForget()}>{t.pinTurnOff}</button>}
    </div>
  );
}
