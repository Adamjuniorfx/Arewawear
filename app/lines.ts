// Cart and order-line helpers. No imports, so they can be tested outside the app.
// For Textiles a line's qty is the number of yards; for everything else it is the number of pieces.

export type CartLine = { id: number; size: string; qty: number; mono?: string; way?: string };

export const isTextile = (type?: string) => type === "Textiles";

// One cart line per product, size and monogram: the same combination merges into one line.
export const lineKey = (l: { id: number; size: string; mono?: string; way?: string }) =>
  [l.id, l.size, l.mono ?? "", l.way ?? ""].join("|");

export function addLine(lines: CartLine[], line: CartLine): CartLine[] {
  const k = lineKey(line);
  const i = lines.findIndex(l => lineKey(l) === k);
  return i >= 0 ? lines.map((l, j) => (j === i ? { ...l, qty: l.qty + line.qty } : l)) : [...lines, line];
}

export function changeLine(lines: CartLine[], key: string, d: number): CartLine[] {
  return lines.map(l => (lineKey(l) === key ? { ...l, qty: l.qty + d } : l)).filter(l => l.qty > 0);
}

export const dropLine = (lines: CartLine[], key: string): CartLine[] => lines.filter(l => lineKey(l) !== key);

// Price of one piece (or one yard), with the monogram fee added when initials are chosen.
export const unitPrice = (price: number, monoFee: number, mono?: string) => price + (mono ? monoFee : 0);

// Letters only, at most three, in capitals. The ranges cover Latin letters plus the Hausa letters
// (ƙ ɗ ɓ ƴ), so no \p escapes are needed and the file compiles for the project's ES2017 target.
export const cleanInitials = (raw: string) => raw.replace(/[^A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0250-\u02AF]/g, "").slice(0, 3).toUpperCase();

// Whole yards from 1 to 999; anything else is null.
export function yardsOf(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 999 ? n : null;
}

export type Words = { size: string; yard: string; yards: string; initials: string; embroidery: string; stamp: string };
export const WORDS_EN: Words = { size: "Size", yard: "yard", yards: "yards", initials: "Initials", embroidery: "Embroidery", stamp: "Stamp" };

// The size or yards, plus the initials and method when there is a monogram. Price and "× qty" are not included.
export function lineText(i: { size: string; qty: number; yard?: boolean; mono?: string; way?: string }, w: Words): string {
  const base = i.yard ? `${i.qty} ${i.qty === 1 ? w.yard : w.yards}` : `${w.size} ${i.size}`;
  if (!i.mono) return base;
  const way = i.way === "stamp" ? w.stamp : i.way === "embroidery" ? w.embroidery : "";
  return `${base} · ${w.initials} ${i.mono}${way ? ` (${way})` : ""}`;
}

// A full order line: name, details, and "× qty" for pieces (yards already say how many).
export function itemLine(name: string, i: { size: string; qty: number; yard?: boolean; mono?: string; way?: string }, w: Words): string {
  return `${name} · ${lineText(i, w)}${i.yard ? "" : ` × ${i.qty}`}`;
}
