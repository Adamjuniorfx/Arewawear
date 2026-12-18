"use client";

import { ArrowLeft, CheckCircle2, Clock, Flag, MapPin, Package, Truck } from "lucide-react";
import type { Order, TrackStep } from "./store";

export type OrderStatusLabels = {
  back: string; title: string; invoice: string; placed: string; delivered: string; notYet: string;
  tracking: string; confirm: string; confirmed: string; waitConfirm: string;
  step: (s: TrackStep) => string;
};

type Props = {
  order: Order;
  L: OrderStatusLabels;
  money: (n: number) => string;
  onBack: () => void;
  onConfirm: () => void;
};

type Row = { key: string; icon: string; title: string; at?: string; now?: boolean; todo?: boolean };

const fmt = (s: string) => new Date(s).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

function Icon({ k }: { k: string }) {
  if (k === "placed") return <Package size={18} />;
  if (k === "pending") return <Clock size={18} />;
  if (k === "confirmed" || k === "received") return <CheckCircle2 size={18} />;
  if (k === "left" || k === "out") return <Truck size={18} />;
  if (k === "reached") return <MapPin size={18} />;
  return <Flag size={18} />;
}

// Vertical timeline like the app's order screen: placed, each tracking step (with the current one tagged),
// then Delivered, then the buyer's own confirmation.
export default function OrderStatus({ order, L, money, onBack, onConfirm }: Props) {
  const steps = order.track ?? [];
  const middle = steps.filter(s => s.kind !== "arrived" && s.kind !== "received");
  const arrived = steps.find(s => s.kind === "arrived");
  const received = steps.find(s => s.kind === "received");
  const delivered = order.status === "delivered";
  const inTransit = order.status === "shipped";

  const rows: Row[] = [
    { key: "placed", icon: "placed", title: L.placed, at: order.date },
    ...middle.map((s, i) => ({
      key: "s" + i, icon: s.kind, title: L.step(s), at: s.at, now: inTransit && i === middle.length - 1,
    })),
    delivered
      ? { key: "end", icon: "arrived", title: L.delivered, at: arrived?.at }
      : { key: "end", icon: "pending", title: L.delivered, todo: true },
  ];
  if (received) rows.push({ key: "rec", icon: "received", title: L.step(received), at: received.at });

  return (
    <div className="os-wrap">
      <div className="os-head">
        <button type="button" className="os-back" onClick={onBack} aria-label={L.back}><ArrowLeft size={22} /></button>
        <div>
          <strong>{L.title}</strong>
          <small>{L.invoice} : {order.id} · {money(order.total)}</small>
        </div>
      </div>

      <ol className="os-timeline">
        {rows.map(r => (
          <li key={r.key} className={"os-row" + (r.todo ? " todo" : "")}>
            <span className={"os-node" + (r.now ? " now" : r.todo ? " todo" : "")}><Icon k={r.icon} /></span>
            <div className="os-text">
              <strong>{r.title}</strong>
              {r.at && <small className="os-time"><Clock size={12} /> {fmt(r.at)}</small>}
              {r.todo && <small className="os-time">{L.notYet}</small>}
              {r.now && <span className="os-pill">{L.tracking}</span>}
            </div>
          </li>
        ))}
      </ol>

      <div className="os-bottom">
        {delivered && received
          ? <button type="button" className="os-confirm done" disabled>{L.confirmed}</button>
          : <button type="button" className="os-confirm" onClick={onConfirm} disabled={!delivered}>{L.confirm}</button>}
        {!delivered && <small className="os-hint">{L.waitConfirm}</small>}
      </div>
    </div>
  );
}
