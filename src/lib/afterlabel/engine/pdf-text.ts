// Synced from afterlabel packages/engine/src/pdf-text.ts at c72a9a6e02d1f13e6b5b93d2e99bcf3ba6564a66 (2026-12-09). Do not edit here: change it in the afterlabel repo and run scripts/sync-afterlabel.sh.
/* eslint-disable */
import type { ChargeLine } from "./types";

// Shared helpers for PDF invoice readers. The browser extracts text with pdf.js; the engine only
// sees the text items, so no PDF library is needed here.

/** One text item from pdf.js getTextContent(): x, y are transform[4], transform[5]; y grows upward. */
export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width?: number;
}

/** A visual line: items on one page within the y tolerance, sorted left to right. */
export interface PdfLine {
  page: number;
  y: number;
  items: PdfTextItem[];
  text: string;
}

export interface PdfInvoiceHeader {
  invoiceNumber: string;
  /** ISO date when the printed date parses, otherwise "". */
  invoiceDate: string;
  accountNumber: string;
  /** ISO currency code, "" when the PDF does not say. */
  currency: string;
  /** Total stated on the invoice, null when none was found. */
  total: number | null;
  pages: number;
}

export type PdfKind = "ups-small-package" | "ups-scs-freight" | "unknown";

/** What every PDF reader returns. Readers never throw; problems go in `warnings`. */
export interface PdfParseResult {
  kind: PdfKind;
  lines: ChargeLine[];
  warnings: string[];
  invoice: PdfInvoiceHeader;
}

/** Items closer than this in y (PDF points) are on the same line. */
export const LINE_TOLERANCE = 2;
/** A parsed total may differ from the stated total by this much before a warning. */
export const TOTAL_TOLERANCE = 0.01;

function isItem(i: unknown): i is PdfTextItem {
  const o = i as PdfTextItem;
  return !!o && typeof o.str === "string" && o.str.trim() !== "" && Number.isFinite(o.x) && Number.isFinite(o.y);
}

/** Groups items into lines by y, then sorts each line by x. Never throws on malformed input. */
export function pdfLines(pages: unknown, tolerance = LINE_TOLERANCE): PdfLine[] {
  const out: PdfLine[] = [];
  if (!Array.isArray(pages)) return out;
  pages.forEach((page, p) => {
    if (!Array.isArray(page)) return;
    const items = page.filter(isItem).sort((a, b) => b.y - a.y || a.x - b.x);
    let cur: PdfTextItem[] = [];
    let y0 = 0;
    const flush = () => {
      if (!cur.length) return;
      cur.sort((a, b) => a.x - b.x);
      out.push({ page: p + 1, y: y0, items: cur, text: cur.map((i) => i.str.trim()).join(" ").replace(/\s+/g, " ") });
      cur = [];
    };
    for (const it of items) {
      if (cur.length && Math.abs(it.y - y0) > tolerance) flush();
      if (!cur.length) y0 = it.y;
      cur.push(it);
    }
    flush();
  });
  return out;
}

export const pageCount = (pages: unknown): number => (Array.isArray(pages) ? pages.length : 0);

// Two decimals required, so weights ("3", "2.4") and references are never read as money.
// Accepts 1,234.56 and 1.234,56; parentheses, a leading or a trailing minus mean negative.
const MONEY_RE = /^\(?-?[$€£]?-?(?:\d{1,3}(?:[,.]\d{3})+|\d+)[.,]\d{2}\)?-?$/;
const CURRENCY_TOKEN_RE = /^(?:USD|EUR|GBP|CAD|CHF|[$€£])$/i;

/** Parses one money token. Returns null when the token is not money. */
export function parseMoney(s: string): number | null {
  const t = String(s ?? "").trim();
  if (!MONEY_RE.test(t)) return null;
  const neg = /^\(.*\)$/.test(t) || t.includes("-");
  const body = t.replace(/[^\d.,]/g, "");
  const v = Number(body.slice(0, -3).replace(/[.,]/g, "") + "." + body.slice(-2));
  return neg && v ? -v : v;
}

/**
 * Splits trailing money tokens off a line. Currency tokens among them are dropped.
 * `max` limits how many amounts are taken from the right (1 for single amount columns).
 */
export function trailingAmounts(text: string, max = Infinity): { desc: string; amounts: number[] } {
  const tokens = text.split(" ").filter(Boolean);
  const amounts: number[] = [];
  let end = tokens.length;
  for (let i = tokens.length - 1; i >= 0 && amounts.length < max; i--) {
    if (CURRENCY_TOKEN_RE.test(tokens[i])) continue;
    const m = parseMoney(tokens[i]);
    if (m === null) break;
    amounts.unshift(m);
    end = i;
  }
  if (!amounts.length) return { desc: text, amounts };
  let head = tokens.slice(0, end);
  while (head.length && CURRENCY_TOKEN_RE.test(head[head.length - 1])) head = head.slice(0, -1);
  return { desc: head.join(" "), amounts };
}

/** First number in a weight-like value ("2.4 lbs" gives 2.4); 0 when there is none. */
export function weight(s: string | undefined): number {
  const m = /\d+(?:[.,]\d+)?/.exec(s ?? "");
  return m ? Number(m[0].replace(",", ".")) : 0;
}

export interface Label {
  key: string;
  /** Regex source for the label text; the colon after it is required and added here. */
  src: string;
}

/**
 * Reads "Label: value" pairs on one line. A value runs to the next known label, so a label
 * that must not be kept (a recipient block printed beside a reference) still ends the value
 * before it. `head` is the text before the first label.
 */
export function labelledFields(text: string, labels: Label[]): { head: string; fields: Record<string, string> } {
  const hits: { key: string; start: number; end: number }[] = [];
  for (const l of labels) {
    const re = new RegExp(`(?:^|\\s)(?:${l.src})\\s*:`, "gi");
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const start = m.index + (m[0].length - m[0].trimStart().length);
      hits.push({ key: l.key, start, end: m.index + m[0].length });
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept = hits.filter((h, i) => !hits.slice(0, i).some((o) => h.start < o.end));
  const fields: Record<string, string> = {};
  kept.forEach((h, i) => {
    if (!(h.key in fields)) fields[h.key] = text.slice(h.end, kept[i + 1]?.start ?? text.length).trim();
  });
  return { head: kept.length ? text.slice(0, kept[0].start).trim() : text, fields };
}

/** Labels that start a personal data block. Their values and the address lines after them are dropped. */
export const PII_LABELS: Label[] = [
  { key: "pii", src: "receiver|recipient|ship ?to|deliver ?to|sender|shipper|consignee|debtor|bill ?to|sold ?to|attention|attn|notify party|contact|address" },
];
/** Address lines read after a personal data label before the block is considered closed. */
export const PII_BLOCK_LINES = 6;

/** Cuts a line at the first personal data label. `hit` is true when one was found. */
export function cutPii(text: string): { text: string; hit: boolean } {
  const re = new RegExp(`(?:^|\\s)(?:${PII_LABELS[0].src})\\s*:`, "i");
  const m = re.exec(text);
  return m ? { text: text.slice(0, m.index).trim(), hit: true } : { text, hit: false };
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const iso = (y: number, m: number, d: number) =>
  m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "";

/** Printed date to ISO. Slashed dates follow `order`; month names are unambiguous. "" when unreadable. */
export function isoDate(s: string, order: "mdy" | "dmy"): string {
  const t = String(s ?? "").trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2}|\d{4})$/.exec(t);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return order === "mdy" ? iso(y, +m[1], +m[2]) : iso(y, +m[2], +m[1]);
  }
  m = /^(\d{1,2})[-\s]([A-Za-z]{3})[A-Za-z]*\.?[-\s,]+(\d{4})$/.exec(t);
  if (m && MONTHS[m[2].toLowerCase()]) return iso(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  m = /^([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(t);
  if (m && MONTHS[m[1].toLowerCase()]) return iso(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
  return "";
}

/** First capture of the first line matching `re`, or "". */
export function findFirst(lines: PdfLine[], re: RegExp): string {
  for (const l of lines) {
    const m = re.exec(l.text);
    if (m) return (m[1] ?? "").trim();
  }
  return "";
}

/** Invoice-level total ("Total Amount Due", "Invoice Total"...), or null. */
export const TOTAL_RE = /\b(?:total amount due|amount due|invoice total|total invoice amount|total due)\b\s*:?\s*(?:[A-Z]{3}\s*)?([$€£]?\s?\(?-?[\d.,]+\.?\d*\)?-?)/i;

/** "Total Balance Due (USD) - Due upon receipt (Net 30: <date>) $5,339.37": the amount ends the line. */
export const BALANCE_DUE_RE = /\b(?:total balance due|balance due)\b/i;

export function findTotal(lines: PdfLine[]): number | null {
  for (const l of lines) {
    const m = TOTAL_RE.exec(l.text);
    if (m) {
      const v = parseMoney(m[1].replace(/\s/g, ""));
      if (v !== null) return v;
    }
  }
  for (const l of lines) {
    if (!BALANCE_DUE_RE.test(l.text)) continue;
    const { amounts } = trailingAmounts(l.text, 1);
    if (amounts.length) return amounts[0];
  }
  return null;
}

export function findCurrency(lines: PdfLine[]): string {
  const text = lines.map((l) => l.text).join("\n");
  const code = /\b(USD|EUR|GBP|CAD|CHF)\b/.exec(text);
  if (code) return code[1];
  if (text.includes("€")) return "EUR";
  if (text.includes("$")) return "USD";
  return "";
}

/** Lines that are totals or balances, never charges. */
export const TOTAL_LINE_RE = /\b(?:total|subtotal|amount due|balance|amount paid)\b/i;
export const PAGE_LINE_RE = /^page \d+(?: of \d+)?$/i;

export const round2 = (n: number) => Math.round(n * 100) / 100;
const fmt = (n: number) => n.toFixed(2);

/** Totals reconciliation. Warnings carry numbers only, never line text. */
export function totalsWarnings(lines: ChargeLine[], total: number | null): string[] {
  if (!lines.length) return [];
  if (total === null) return ["No invoice total found in the PDF, so the parsed lines were not checked against it."];
  const sum = round2(lines.reduce((s, l) => s + l.net, 0));
  return Math.abs(sum - total) > TOTAL_TOLERANCE
    ? [`Parsed charges add up to ${fmt(sum)} but the invoice states ${fmt(total)} (difference ${fmt(round2(total - sum))}). Some lines may be missing or misread.`]
    : [];
}

export function emptyHeader(pages = 0): PdfInvoiceHeader {
  return { invoiceNumber: "", invoiceDate: "", accountNumber: "", currency: "", total: null, pages };
}
