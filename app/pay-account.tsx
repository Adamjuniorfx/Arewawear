"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { PayDetails } from "./auth";

/** The words the card shows. The profile passes the app's language; the admin passes English. */
export type PayLabels = {
  title: string; none: string; add: string; edit: string; save: string; saving: string; cancel: string;
  saved: string; fail: string; partial: string; noShop: string; bank: string; accName: string; accNo: string;
};

const blank: PayDetails = { bankName: "", accountName: "", accountNumber: "" };
/** A payment account counts as set only when all three parts are filled in. */
const isSet = (p: PayDetails | null | undefined): p is PayDetails => !!(p && p.bankName && p.accountName && p.accountNumber);

/** One person's payment account, shown with an Edit button. The person edits their own; the admin can edit anyone's. */
export function PayAccountCard({ current, onSave, L }: { current: PayDetails | null; onSave: (pay: PayDetails) => Promise<string | null>; L: PayLabels }) {
  const [saved, setSaved] = useState<PayDetails | null>(null); // what was just saved, until the live copy catches up
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState<PayDetails>(blank);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  // Once the live copy changes, the local copy is no longer needed.
  useEffect(() => { setSaved(null); }, [current?.bankName, current?.accountName, current?.accountNumber]);

  const view = saved ?? current;
  const has = isSet(view);

  function startEdit() { setF(view && has ? view : blank); setMsg(""); setEditing(true); }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const pay: PayDetails = { bankName: f.bankName.trim(), accountName: f.accountName.trim(), accountNumber: f.accountNumber.replace(/\s/g, "") };
    const filled = [pay.bankName, pay.accountName, pay.accountNumber].filter(Boolean).length;
    if (filled > 0 && filled < 3) { setMsg(L.partial); return; }
    setBusy(true);
    const err = await onSave(pay);
    setBusy(false);
    if (err) { setMsg(err === "noshop" ? L.noShop : L.fail); return; }
    setSaved(pay); setEditing(false); setMsg(L.saved);
  }

  return (
    <div className="pay-card">
      <div className="pay-head">
        <strong>{L.title}</strong>
        {!editing && <button type="button" className="pay-link" onClick={startEdit}>{has ? L.edit : L.add}</button>}
      </div>
      {editing ? (
        <form className="pay-form" onSubmit={submit}>
          <label>{L.bank}<input value={f.bankName} onChange={e => setF({ ...f, bankName: e.target.value })} /></label>
          <label>{L.accName}<input value={f.accountName} onChange={e => setF({ ...f, accountName: e.target.value })} /></label>
          <label>{L.accNo}<input inputMode="numeric" value={f.accountNumber} onChange={e => setF({ ...f, accountNumber: e.target.value.replace(/[^\d ]/g, "") })} /></label>
          <div className="pay-actions">
            <button type="submit" className="primary-btn" disabled={busy}>{busy ? L.saving : L.save}</button>
            <button type="button" className="outline-btn" onClick={() => { setEditing(false); setMsg(""); }}>{L.cancel}</button>
          </div>
        </form>
      ) : has && view ? (
        <div className="wz-bank">
          <div><small>{L.bank}</small><strong>{view.bankName}</strong></div>
          <div><small>{L.accName}</small><strong>{view.accountName}</strong></div>
          <div><small>{L.accNo}</small><strong>{view.accountNumber}</strong></div>
        </div>
      ) : <p className="pay-note">{L.none}</p>}
      {msg && <p className="pay-note">{msg}</p>}
    </div>
  );
}
