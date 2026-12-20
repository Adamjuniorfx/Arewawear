"use client";

import { ArrowRight, Check, Phone, X } from "lucide-react";
import { dict } from "./i18n";
import type { Order, Settings, Tailor } from "./store";
import { itemLine } from "./lines";

type T = (typeof dict)["en"];
export type CheckoutStep = "pay" | "ask" | "tailor" | "done";

type Props = {
  t: T;
  order: Order;
  step: CheckoutStep;
  settings: Settings;
  tailors: Tailor[];
  money: (n: number) => string;
  groupLabel: (s?: string) => string;
  supportPhone: string;
  canViewOrders: boolean;
  onPaid: (paid: boolean) => void;
  onYes: () => void;
  onNo: () => void;
  onChoose: (tailor: Tailor) => void;
  onViewOrders: () => void;
  onClose: () => void;
};

// After an order is placed: the payment page, then the "do you want your cloth sewn?" popup,
// then either the find-a-tailor page (Yes) or delivery confirmation (No).
export function CheckoutSheet({ t, order, step, settings, tailors, money, groupLabel, supportPhone, canViewOrders, onPaid, onYes, onNo, onChoose, onViewOrders, onClose }: Props) {
  const cash = order.payMethod === "cash";
  const hasBank = !!(settings.bankName && settings.accountNumber);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="request-modal co-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X /></button>

        {step === "pay" && (
          <>
            <div className="eyebrow"><span /> {t.coPayEyebrow}</div>
            <h2>{t.coPayH2}</h2>
            <p className="co-note">{t.coOrder}: {order.id}</p>
            <div className="wz-sum big"><span>{t.coAmount}</span><strong>{money(order.total)}</strong></div>
            {cash && <p className="co-note">{t.coCashNote}</p>}
            {!cash && hasBank && (
              <div className="wz-bank co-bank">
                <p>{t.coTransferNote}</p>
                <div><small>{t.coBank}</small><strong>{settings.bankName}</strong></div>
                <div><small>{t.coAccName}</small><strong>{settings.accountName}</strong></div>
                <div><small>{t.coAccNo}</small><strong>{settings.accountNumber}</strong></div>
              </div>
            )}
            {!cash && !hasBank && (
              <div className="co-note">
                <p>{t.coNoBank}</p>
                <a className="outline-btn full" href={`tel:+${supportPhone}`}><Phone size={17} /> {t.coCallPay}</a>
              </div>
            )}
            {cash && <button type="button" className="primary-btn full co-cta" onClick={() => onPaid(false)}>{t.coContinue} <ArrowRight size={16} /></button>}
            {!cash && hasBank && <button type="button" className="primary-btn full co-cta" onClick={() => onPaid(true)}><Check size={16} /> {t.coPaid}</button>}
          </>
        )}

        {step === "ask" && (
          <>
            <div className="eyebrow"><span /> {t.coOrder}: {order.id}</div>
            <h2>{t.coAskH2}</h2>
            <p className="co-note">{t.coAskP}</p>
            <div className="co-actions">
              <button type="button" className="primary-btn" onClick={onYes}>{t.coYes} <ArrowRight size={16} /></button>
              <button type="button" className="outline-btn" onClick={onNo}>{t.coNo}</button>
            </div>
          </>
        )}

        {step === "tailor" && (
          <>
            <div className="eyebrow"><span /> {t.coFindEyebrow}</div>
            <h2>{t.coFindH2}</h2>
            <p className="co-note">{t.coFindP}</p>
            {tailors.length === 0 && <div className="empty">{t.coFindEmpty}</div>}
            {tailors.map(tl => (
              <div key={tl.name} className="co-tailor">
                <div className="tailor-avatar">{tl.initials}</div>
                <div className="co-tailor-info">
                  <strong>{tl.name}</strong>
                  <small>{tl.city} · {groupLabel(tl.specialty)}</small>
                  <small>{tl.accepting ? t.tpAccepting : t.tpBusy}</small>
                </div>
                <button type="button" className="primary-btn" disabled={!tl.accepting} onClick={() => onChoose(tl)}>{t.coChoose}</button>
              </div>
            ))}
          </>
        )}

        {step === "done" && (
          <>
            <div className="eyebrow"><span /> {t.coDelEyebrow}</div>
            <h2>{t.coDelH2}</h2>
            <p className="co-note">{t.coDelP}</p>
            <dl className="wz-review">
              <div><dt>{t.coOrder}</dt><dd>{order.id}</dd></div>
              <div><dt>{t.coItems}</dt><dd>{order.items.map(i => itemLine(i.name, i, { size: t.size, yard: t.yard, yards: t.yards, initials: t.monoInit, embroidery: t.monoEmb, stamp: t.monoStamp })).join(", ")}</dd></div>
              <div><dt>{t.coMethod}</dt><dd>{order.delivery === "delivery" ? `${t.ordDeliver}: ${order.buyerAddress ?? ""}` : t.ordPickup}</dd></div>
              <div><dt>{t.coPaidStatus}</dt><dd>{cash ? t.coPayCash : order.paid ? t.coPaidSent : t.coUnpaid}</dd></div>
              <div className="tot"><dt>{t.ordTotal}</dt><dd>{money(order.total)}</dd></div>
            </dl>
            <div className="co-actions">
              {canViewOrders && <button type="button" className="outline-btn" onClick={onViewOrders}>{t.myOrders}</button>}
              <button type="button" className="primary-btn" onClick={onClose}>{t.coDone}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
