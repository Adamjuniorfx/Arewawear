"use client";

import { useEffect, useState } from "react";
import { dict } from "./i18n";
import { cloudAuthUser, cloudEnabled, cloudPhoneStart, cloudPhoneVerify, cloudSave, watchDoc, type Row } from "./cloud";
import { normPhone, type Account } from "./auth";

type T = (typeof dict)["en"];
type IdCheck = { status?: string };

/** Nigerian numbers: 0803… and 803… (10 digits) both become 234803…; other numbers keep their digits. */
const intlPhone = (s: string) => {
  const d = s.replace(/\D/g, "");
  return d.length === 10 && !d.startsWith("0") ? "234" + d : normPhone(s);
};

/** Shrink a photo to a JPEG data link (about 150–300 KB), so it can be saved with the record. */
async function shrink(file: File, maxSide = 1100): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error("image"));
      i.src = url;
    });
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The verification steps on a profile: email, phone by SMS, admin-approved badge, ID photo. */
export function VerifyPanel({ t, account }: { t: T; account: Account }) {
  const uid = account.id;
  const [user, setUser] = useState<Row | null>(null);
  const [badge, setBadge] = useState(false);
  const [idCheck, setIdCheck] = useState<IdCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phone, setPhone] = useState(account.phone.startsWith("234") ? "+" + account.phone : account.phone);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [phoneErr, setPhoneErr] = useState("");
  const [phoneNote, setPhoneNote] = useState("");
  const [idErr, setIdErr] = useState("");
  const [idNote, setIdNote] = useState("");

  useEffect(() => {
    if (!cloudEnabled) return;
    let live = true;
    cloudAuthUser().then(u => { if (live) setUser(u); }).catch(() => {});
    return () => { live = false; };
  }, [uid]);
  useEffect(() => watchDoc(`badges/${uid}`, d => setBadge(!!d?.approved)), [uid]);
  useEffect(() => watchDoc(`id_checks/${uid}`, d => setIdCheck(d as IdCheck | null)), [uid]);

  if (!cloudEnabled) return (
    <div className="ver"><h3>{t.veTitle}</h3><p className="au-note">{t.veOffline}</p></div>
  );

  const emailOk = !!user?.email_confirmed_at;
  // the SMS check counts only for the number on the account now, which the person may have changed since
  const phoneOk = !!user?.phone_confirmed_at && normPhone(String(user?.phone ?? "")) === normPhone(account.phone);
  const idStatus = idCheck?.status || "";
  const idLine = idStatus === "approved" ? t.veIdOk : idStatus === "pending" ? t.veIdPending : idStatus === "rejected" ? t.veIdNo : t.veIdNone;
  const smsError = (e: unknown) => (/already|registered|exists|taken|in use/i.test(e instanceof Error ? e.message : "") ? t.veSmsTaken : t.veSmsOff);

  async function sendCode() {
    const p = intlPhone(phone);
    if (p.length < 10 || p.length > 15) { setPhoneErr(t.auErrPhone); return; }
    setBusy(true); setPhoneErr(""); setPhoneNote("");
    try { await cloudPhoneStart("+" + p); setCodeSent(true); setPhoneNote(t.veCodeSent); }
    catch (e) { setPhoneErr(smsError(e)); }
    finally { setBusy(false); }
  }
  async function confirmCode() {
    setBusy(true); setPhoneErr("");
    let ok = false;
    try { await cloudPhoneVerify("+" + intlPhone(phone), code.trim()); ok = true; }
    catch { setPhoneErr(t.veCodeBad); }
    if (ok) {
      setPhoneOpen(false); setCodeSent(false); setCode(""); setPhoneNote("");
      setUser(await cloudAuthUser().catch(() => null));
    }
    setBusy(false);
  }
  async function pickId(file: File | undefined) {
    if (!file) return;
    setBusy(true); setIdErr(""); setIdNote("");
    try {
      const photo = await shrink(file);
      const when = new Date().toISOString();
      await cloudSave("id_photos", uid, { photo, date: when }, uid);
      await cloudSave("id_checks", uid, { status: "pending", date: when }, uid);
      setIdCheck({ status: "pending" });
      setIdNote(t.veIdSaved);
    } catch { setIdErr(t.veSaveFail); }
    finally { setBusy(false); }
  }

  return (
    <div className="ver">
      <h3>{t.veTitle}</h3>

      <div className={"ver-row" + (emailOk ? " ok" : "")}>
        <b>{emailOk ? "✓" : "–"}</b>
        <div><strong>{emailOk ? t.veEmailOk : t.veEmailNo}</strong></div>
      </div>

      <div className={"ver-row" + (phoneOk ? " ok" : "")}>
        <b>{phoneOk ? "✓" : "–"}</b>
        <div>
          <strong>{phoneOk ? t.vePhoneOk : t.vePhoneNo}</strong>
          {!phoneOk && !phoneOpen && <button type="button" className="ver-link" onClick={() => setPhoneOpen(true)}>{t.veVerifySms}</button>}
        </div>
      </div>
      {!phoneOk && phoneOpen && (
        <div className="ver-sub">
          {!codeSent ? (
            <>
              <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="0803 000 0000" />
              <button type="button" className="primary-btn" disabled={busy} onClick={sendCode}>{busy ? t.veBusy : t.veSendCode}</button>
            </>
          ) : (
            <>
              <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} placeholder={t.veCodeLabel} />
              <button type="button" className="primary-btn" disabled={busy || code.length !== 6} onClick={confirmCode}>{busy ? t.veBusy : t.veConfirm}</button>
            </>
          )}
          {phoneNote && <p className="au-note">{phoneNote}</p>}
          {phoneErr && <div className="au-err">{phoneErr}</div>}
          <button type="button" className="ver-link" onClick={() => { setPhoneOpen(false); setCodeSent(false); setPhoneErr(""); setPhoneNote(""); }}>{t.auBack}</button>
        </div>
      )}

      <div className={"ver-row" + (badge ? " ok" : "")}>
        <b>{badge ? "✓" : "–"}</b>
        <div><strong>{badge ? t.veBadgeOk : t.veBadgeNo}</strong></div>
      </div>

      <div className={"ver-row" + (idStatus === "approved" ? " ok" : "")}>
        <b>{idStatus === "approved" ? "✓" : "–"}</b>
        <div><strong>{t.veIdTitle}</strong><small>{idLine}</small></div>
      </div>
      {idStatus !== "approved" && (
        <div className="ver-sub">
          <label className="ver-upload">
            <input type="file" accept="image/*" disabled={busy} onChange={e => { pickId(e.target.files?.[0]); e.target.value = ""; }} />
            {busy ? t.veBusy : t.veUpload}
          </label>
          <p className="au-note">{t.veIdHint}</p>
          {idNote && <p className="au-note">{idNote}</p>}
          {idErr && <div className="au-err">{idErr}</div>}
        </div>
      )}
    </div>
  );
}
