// Cart and order-line helpers. No imports, so they can be tested outside the app.
// For Textiles a line's qty is the number of yards; for everything else it is the number of pieces.

export type Monogram = { fee: number; ways: string[] };  // ways: "embroidery" | "stamp"
export type CartLine = { id: number; size: string; qty: number; mono?: string; way?: string };

export const isTextile = (type?: string) => type === "Textiles";
export const isClothing = (type?: string) => type === "Men's wear" || type === "Women's wear" || type === "Readymate";
// A Monogram item is the initials themselves, so its initials are always asked in the bag.
export const isMonogram = (type?: string) => type === "Monogram";

// Clothing offers a monogram by default (free, both methods) unless the seller sets its own.
// Textiles never have one. null means the seller turned it off; other categories need the seller to turn it on.
export const DEFAULT_MONO: Monogram = { fee: 0, ways: ["embroidery", "stamp"] };
export function monoOf(type?: string, mono?: Monogram | null): Monogram | undefined {
  if (isMonogram(type)) return mono || DEFAULT_MONO;
  if (isTextile(type) || mono === null) return undefined;
  if (mono) return mono;
  return isClothing(type) ? DEFAULT_MONO : undefined;
}

// One cart line per product, size and monogram: the same combination merges when a product is added again.
export const lineKey = (l: { id: number; size: string; mono?: string; way?: string }) =>
  [l.id, l.size, l.mono ?? "", l.way ?? ""].join("|");

export function addLine(lines: CartLine[], line: CartLine): CartLine[] {
  const k = lineKey(line);
  const i = lines.findIndex(l => lineKey(l) === k);
  return i >= 0 ? lines.map((l, j) => (j === i ? { ...l, qty: l.qty + line.qty } : l)) : [...lines, line];
}

// Cart edits work on a line's position, so two lines with the same details stay separate.
export function changeLine(lines: CartLine[], idx: number, d: number): CartLine[] {
  return lines.map((l, k) => (k === idx ? { ...l, qty: l.qty + d } : l)).filter(l => l.qty > 0);
}

export const dropLine = (lines: CartLine[], idx: number): CartLine[] => lines.filter((_, k) => k !== idx);

// Sets the initials and method of one line. Clearing the initials also clears the method.
export function setLineMono(lines: CartLine[], idx: number, mono: string, way?: string): CartLine[] {
  return lines.map((l, k) => (k === idx ? { ...l, mono: mono || undefined, way: mono ? way : undefined } : l));
}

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

// Cap sizes are numbers only. Several can be typed at once: "56, 57 58".
export const numbersOnly = (raw: string) => raw.replace(/[^0-9,\s]/g, "");
export function capSizes(raw: string): string[] {
  const out: string[] = [];
  for (const tok of raw.split(/[\s,]+/)) {
    if (!/^\d{1,3}$/.test(tok)) continue;
    const n = String(Number(tok));
    if (n !== "0" && !out.includes(n)) out.push(n);
  }
  return out;
}

export type Words = { size: string; yard: string; yards: string; initials: string; embroidery: string; stamp: string };
export const WORDS_EN: Words = { size: "Size", yard: "yard", yards: "yards", initials: "Initials", embroidery: "Embroidery", stamp: "Stamp" };

// The size or yards, plus the initials and method when there is a monogram. Price and "× qty" are not included.
// An item without a size (a Monogram item) shows only its initials.
export function lineText(i: { size: string; qty: number; yard?: boolean; mono?: string; way?: string }, w: Words): string {
  const base = i.yard ? `${i.qty} ${i.qty === 1 ? w.yard : w.yards}` : i.size ? `${w.size} ${i.size}` : "";
  if (!i.mono) return base;
  const way = i.way === "stamp" ? w.stamp : i.way === "embroidery" ? w.embroidery : "";
  const initials = `${w.initials} ${i.mono}${way ? ` (${way})` : ""}`;
  return base ? `${base} · ${initials}` : initials;
}

// A full order line: name, details, and "× qty" for pieces (yards already say how many).
export function itemLine(name: string, i: { size: string; qty: number; yard?: boolean; mono?: string; way?: string }, w: Words): string {
  const details = [name, lineText(i, w)].filter(Boolean).join(" · ");
  return `${details}${i.yard ? "" : ` × ${i.qty}`}`;
}
