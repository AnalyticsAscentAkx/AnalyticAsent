// Synced from afterlabel packages/engine/src/scs-pdf.ts at 85f3d10eac1c51e90043621aa36dffc2c8300552 (2026-12-09). Do not edit here: change it in the afterlabel repo and run scripts/sync-afterlabel.sh.
/* eslint-disable */
import type { ChargeLine } from "./types";
import {
  PAGE_LINE_RE, PII_BLOCK_LINES, PII_LABELS, TOTAL_LINE_RE, cutPii, emptyHeader, findCurrency, findFirst, findTotal,
  isoDate, labelledFields, pageCount, pdfLines, totalsWarnings, trailingAmounts, weight,
  type Label, type PdfInvoiceHeader, type PdfLine, type PdfParseResult, type PdfTextItem,
} from "./pdf-text";
import { KNOWN_CHARGE_RE } from "./ups-pdf";

// Reader for the UPS Supply Chain Solutions (SCS) air freight invoice PDF. Built from the public
// description of these invoices, not from a real file: see docs/PLAN.md for what to confirm first.
//
// Expected shape, per shipment:
//   HAWB: / MAWB: / Shipment No: / Customer Ref: / Origin: / Destination: / Pieces: /
//   Actual Weight: / Chargeable Weight: / Service:        labelled lines; a new HAWB starts a shipment
//   <charge description> <amount>                         one amount column, rightmost
// A second layout, seen on a real SCS invoice (2026-12-09), is read by readScsTable below: shipment fields
// in a column table under "Master AWB No. / House AWB No. / Origin / Dest", and charges in a table headed
// "Code / Charge Description / Basis / Rate / Amt", one row per charge code, descriptions wrapped above and
// below the code row.
// Mapping: trackingNo = HAWB (or shipment number), refs = [customer ref, shipment number, MAWB],
// enteredWeight = actual, billedWeight = chargeable, zone = "origin-destination", freight = true.
// Duties and taxes stay as lines; classifyLine marks them pass-through so analyse() keeps them
// out of carrier cost.

/** Markers of an SCS freight invoice. */
export const SCS_RE = /UPS Supply Chain Solutions|\bSCS-\d{4,}\b/i;

const SCS_LABELS: Label[] = [
  { key: "hawb", src: "hawb(?: no\\.?)?|house (?:air )?waybill(?: no\\.?| number)?" },
  { key: "mawb", src: "mawb(?: no\\.?)?|master (?:air )?waybill(?: no\\.?| number)?" },
  { key: "shipNo", src: "shipment (?:no\\.?|number|id)" },
  { key: "ref", src: "customer ref(?:erence)?|your ref(?:erence)?|reference" },
  { key: "date", src: "shipment date|departure date|flight date" },
  { key: "origin", src: "origin(?: airport)?" },
  { key: "dest", src: "destination(?: airport)?" },
  { key: "pieces", src: "pieces|pcs\\.?" },
  { key: "actual", src: "actual weight|gross weight|gross wt\\.?" },
  { key: "chargeable", src: "chargeable weight|chargeable wt\\.?|chg\\.? wt\\.?" },
  { key: "volume", src: "volume" },
  { key: "service", src: "service|product" },
  // Header labels, listed so their values end where they should; not used per shipment.
  { key: "hdr", src: "invoice (?:no\\.?|number|date)|account (?:no\\.?|number)|currency" },
  ...PII_LABELS,
];

interface FreightShipment {
  hawb: string;
  mawb: string;
  shipNo: string;
  ref: string;
  date: string;
  origin: string;
  dest: string;
  pieces: string;
  actual: number;
  chargeable: number;
  service: string;
}

interface Pending {
  ship: FreightShipment;
  page: number;
  desc: string;
  net: number;
}

const first = (v: string | undefined) => (v ?? "").split(" ")[0];

export function scsPdfHeader(lines: PdfLine[], pages: number): PdfInvoiceHeader {
  const date = findFirst(lines, /\binvoice date\s*:?\s*(\d{1,2}[-\s][A-Za-z]{3,9}[-\s]\d{4}|\S+)/i);
  return {
    ...emptyHeader(pages),
    invoiceNumber: findFirst(lines, /\binvoice (?:no\.?|number)\s*:?\s*([A-Z0-9-]{4,})/i) || findFirst(lines, /\b(SCS-\d{4,})\b/),
    invoiceDate: isoDate(date, "dmy") || wrappedDate(lines, /^inv(?:oice)? date:?$/i),
    accountNumber:
      findFirst(lines, /\b(?:account|customer) (?:no\.?|number)\s*:?\s*([A-Z0-9-]{4,})/i) ||
      findFirst(lines, /\bclient acc(?:oun)?t\.?\s*:?\s*([A-Z0-9-]{4,})/i),
    currency: findFirst(lines, /\bcurrency\s*:?\s*([A-Z]{3})\b/) || findCurrency(lines),
    total: findTotal(lines),
  };
}

/** Reads a UPS Supply Chain Solutions air freight invoice PDF into charge lines. Never throws. */
export function parseScsPdf(pages: PdfTextItem[][]): PdfParseResult {
  const n = pageCount(pages);
  try {
    return readScsPdf(pdfLines(pages), n);
  } catch (e) {
    return { kind: "ups-scs-freight", lines: [], warnings: [`Could not read this PDF (${(e as Error)?.name ?? "error"}).`], invoice: emptyHeader(n) };
  }
}

function readScsPdf(all: PdfLine[], pages: number): PdfParseResult {
  const invoice = scsPdfHeader(all, pages);
  const table = readScsTable(all, invoice);
  if (table) return table;
  const pending: Pending[] = [];
  let cur: FreightShipment | null = null;
  let pii = 0;
  let skipped = 0;

  for (const line of all) {
    // Privacy: debtor, shipper and consignee blocks are cut here and their address lines skipped below.
    const cut = cutPii(line.text);
    const text = cut.text;
    if (cut.hit) pii = PII_BLOCK_LINES;
    if (!text || PAGE_LINE_RE.test(text) || TOTAL_LINE_RE.test(text)) continue;
    const { desc, amounts } = trailingAmounts(text, 1);

    const { fields } = labelledFields(text, SCS_LABELS);
    const known = Object.keys(fields).filter((k) => k !== "pii");
    // A labelled line is shipment data even when a value looks like money ("Chargeable Weight: 240.00").
    if (known.length) {
      pii = 0;
      const hawb = first(fields.hawb);
      const shipNo = first(fields.shipNo);
      const isNew = !cur || (hawb && hawb !== cur.hawb) || (!hawb && shipNo && cur.shipNo && shipNo !== cur.shipNo);
      if (isNew && (hawb || shipNo)) {
        cur = { hawb: "", mawb: "", shipNo: "", ref: "", date: "", origin: "", dest: "", pieces: "", actual: 0, chargeable: 0, service: "" };
      }
      if (cur) applyFields(cur, fields);
      continue;
    }

    if (pii > 0) {
      if (!(amounts.length && desc && KNOWN_CHARGE_RE.test(desc))) { pii--; continue; }
      pii = 0;
    }
    if (!amounts.length || !desc) continue;
    if (cur) pending.push({ ship: cur, page: line.page, desc, net: amounts[0] });
    else skipped++;
  }

  const lines = pending.map((p) => toChargeLine(p, invoice));
  const warnings: string[] = [];
  if (!lines.length) warnings.push("No charge lines found in this PDF. The layout may differ from the UPS Supply Chain Solutions invoice layout this reader expects.");
  if (skipped) warnings.push(`${skipped} line(s) with amounts were outside any shipment and were not read.`);
  warnings.push(...totalsWarnings(lines, invoice.total));
  return { kind: "ups-scs-freight", lines, warnings, invoice };
}

function applyFields(s: FreightShipment, f: Record<string, string>) {
  if (f.hawb) s.hawb = first(f.hawb);
  if (f.mawb) s.mawb = first(f.mawb);
  if (f.shipNo) s.shipNo = first(f.shipNo);
  if (f.ref) s.ref = first(f.ref);
  if (f.date) s.date = isoDate(f.date, "dmy");
  if (f.origin) s.origin = first(f.origin);
  if (f.dest) s.dest = first(f.dest);
  if (f.pieces) s.pieces = first(f.pieces);
  if (f.actual) s.actual = weight(f.actual);
  if (f.chargeable) s.chargeable = weight(f.chargeable);
  if (f.service) s.service = f.service;
}

function toChargeLine(p: Pending, invoice: PdfInvoiceHeader): ChargeLine {
  const s = p.ship;
  const tracking = s.hawb || s.shipNo;
  // Privacy: raw holds only recognised shipment fields and the charge, never a printed block.
  const raw: Record<string, string> = { Page: String(p.page) };
  if (s.hawb) raw.HAWB = s.hawb;
  if (s.mawb) raw.MAWB = s.mawb;
  if (s.origin) raw.Origin = s.origin;
  if (s.dest) raw.Destination = s.dest;
  if (s.pieces) raw.Pieces = s.pieces;
  raw["Charge Description"] = p.desc;
  raw.Amount = p.net.toFixed(2);
  return {
    carrier: "UPS",
    invoiceId: invoice.invoiceNumber,
    invoiceDate: s.date || invoice.invoiceDate,
    trackingNo: tracking,
    leadTrackingNo: tracking,
    refs: [s.ref, s.shipNo, s.mawb],
    chargeCategory: "",
    chargeCode: "",
    chargeClassification: "",
    description: p.desc,
    net: p.net,
    enteredWeight: s.actual,
    billedWeight: s.chargeable,
    zone: s.origin && s.dest ? `${s.origin}-${s.dest}` : "",
    serviceLevel: s.service || "Air freight",
    freight: true,
    raw,
  };
}

// ------------------------------------------------------------------ column table layout

/** Charge codes as printed in the Code column: AFT-01, FSC-AIR, DUT-ADV. */
export const SCS_CODE_RE = /^[A-Z]{2,4}-[A-Z0-9]{2,4}$/;
const CHARGE_HEADER_RE = /^charge description$/i;
const FINAL_TOTAL_RE = /\btotal\b/i;
const SUBTOTAL_RE = /\bsub-?total\b/i;
/** Fragments of a cell more than this far below or above their row are not part of it (PDF points). */
const ROW_REACH = 14;

const words = (items: PdfTextItem[]) => items.map((i) => i.str.trim()).join(" ").replace(/\s+/g, " ").trim();
/** Joins wrapped fragments top to bottom; a fragment ending in "-" ("2026-11-") runs into the next. */
const joinWrapped = (parts: string[]) => parts.reduce((a, b) => (!a ? b : /-$/.test(a) ? a + b : `${a} ${b}`), "");
const dash = (s: string) => s.replace(/^[\s\u2014\u2013-]+|[\s\u2014\u2013-]+$/g, "");

/** A label item ("Inv Date:") whose value wraps onto the next line under the label: "2026-11-" then "20". */
function wrappedDate(lines: PdfLine[], label: RegExp): string {
  for (let i = 0; i < lines.length; i++) {
    const at = lines[i].items.findIndex((it) => label.test(it.str.trim()));
    if (at < 0) continue;
    const lab = lines[i].items[at];
    const parts = [words(lines[i].items.slice(at + 1))];
    // The continuation is the first item under the label within reach; other columns' lines may come between.
    for (let j = i + 1; /-$/.test(parts[0]) && j < lines.length && lines[j].page === lines[i].page && lab.y - lines[j].y <= ROW_REACH; j++) {
      const under = lines[j].items.filter((it) => Math.abs(it.x - lab.x) < 8);
      if (under.length) {
        parts.push(words(under));
        break;
      }
    }
    return isoDate(joinWrapped(parts), "dmy");
  }
  return "";
}

interface Column { key: string; x: number }

/** Cells under a header row: each item goes to the rightmost column starting at or left of it. */
function readColumns(lines: PdfLine[], from: number, cols: Column[], stop: (l: PdfLine) => boolean): Record<string, string> {
  const sorted = [...cols].sort((a, b) => a.x - b.x);
  const parts: Record<string, string[]> = {};
  for (let i = from; i < lines.length && lines[i].page === lines[from].page && !stop(lines[i]); i++) {
    for (const it of lines[i].items) {
      const col = [...sorted].reverse().find((c) => it.x >= c.x - 3);
      if (col) (parts[col.key] ??= []).push(it.str.trim());
    }
  }
  return Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, joinWrapped(v)]));
}

const SHIPMENT_COLS: { key: string; re: RegExp }[] = [
  { key: "mawb", re: /^master awb|^mawb/i },
  { key: "hawb", re: /^house awb|^hawb/i },
  { key: "route", re: /^origin/i },
  { key: "flight", re: /^flight/i },
];

function tableShipment(all: PdfLine[]): FreightShipment | null {
  const h = all.findIndex((l) => l.items.some((it) => /^house awb|^hawb\b/i.test(it.str.trim())));
  if (h < 0) return null;
  // Every header item is a column, named or not, so a cell we do not read ("Incoterm / Payment") cannot
  // spill into its neighbour. A header that wraps ("Payment" under "Incoterm /") is a header line too.
  let from = h + 1;
  const head = [...all[h].items];
  while (from < all.length && all[from].page === all[h].page && all[h].y - all[from].y < 8) head.push(...all[from++].items);
  const cols: Column[] = head.map((it) => ({ key: SHIPMENT_COLS.find((c) => c.re.test(it.str.trim()))?.key ?? `x${Math.round(it.x)}`, x: it.x }));
  // Values sit between the header and the next labelled line ("Volume:", "Pieces:").
  const cells = readColumns(all, from, cols, (l) => /:/.test(l.text) || SCS_CODE_RE.test(l.items[0]?.str.trim() ?? ""));
  const s: FreightShipment = { hawb: "", mawb: "", shipNo: "", ref: "", date: "", origin: "", dest: "", pieces: "", actual: 0, chargeable: 0, service: "" };
  s.mawb = first(cells.mawb);
  s.hawb = first(cells.hawb);
  const route = /\b([A-Z]{3})\s*(?:\u2192|->|-|to)\s*([A-Z]{3})\b/.exec(cells.route ?? "");
  if (route) [s.origin, s.dest] = [route[1], route[2]];
  const etd = /(\d{4}-\d{2}-\d{2})/.exec(cells.flight ?? "");
  if (etd) s.date = isoDate(etd[1], "dmy");
  // Pieces and weights are labelled ("Pieces: 4 Pallets Gross Wt: 640.0 kg Chg Wt: 712.5 kg").
  for (const l of all.slice(h + 1, h + 8)) {
    const { fields } = labelledFields(cutPii(l.text).text, SCS_LABELS);
    if (fields.pieces) s.pieces = first(fields.pieces);
    if (fields.actual) s.actual = weight(fields.actual);
    if (fields.chargeable) s.chargeable = weight(fields.chargeable);
  }
  return s.hawb || s.mawb ? s : null;
}

/**
 * The column table layout. Returns null when the PDF has no "Charge Description" table header, so the
 * labelled reader runs instead. Only the description column of the charge table is read as text, so
 * nothing from the address blocks above can reach a charge line.
 */
function readScsTable(all: PdfLine[], invoice: PdfInvoiceHeader): PdfParseResult | null {
  const h = all.findIndex((l) => l.items.some((it) => CHARGE_HEADER_RE.test(it.str.trim())) && l.items.some((it) => /^code$/i.test(it.str.trim())));
  if (h < 0) return null;
  const descItem = all[h].items.find((it) => CHARGE_HEADER_RE.test(it.str.trim()))!;
  const nextCol = all[h].items.filter((it) => it.x > descItem.x + 1).sort((a, b) => a.x - b.x)[0];
  const descFrom = descItem.x - 3;
  const descTo = nextCol ? nextCol.x - 3 : Infinity;
  const ship = tableShipment(all.slice(0, h)) ?? tableShipment(all);
  const warnings: string[] = [];
  if (!ship) warnings.push("No air waybill found above the charge table; charges are listed without a shipment.");
  const s: FreightShipment = ship ?? { hawb: "", mawb: "", shipNo: invoice.invoiceNumber, ref: "", date: "", origin: "", dest: "", pieces: "", actual: 0, chargeable: 0, service: "" };

  interface Row { page: number; y: number; code: string; net: number; parts: { y: number; text: string }[] }
  const rows: Row[] = [];
  const loose: { page: number; y: number; text: string }[] = [];
  for (let i = h + 1; i < all.length; i++) {
    const l = all[i];
    if (FINAL_TOTAL_RE.test(l.text) && !SUBTOTAL_RE.test(l.text)) break;
    if (SUBTOTAL_RE.test(l.text) || PAGE_LINE_RE.test(l.text) || /^(?:amt|amount|foreign)\b/i.test(l.text)) continue;
    const code = l.items[0]?.str.trim() ?? "";
    const { desc, amounts } = trailingAmounts(l.text, 1);
    if (SCS_CODE_RE.test(code) && amounts.length) {
      rows.push({ page: l.page, y: l.y, code, net: amounts[0], parts: [] });
    } else if (amounts.length && desc && l.items[0].x > descItem.x + 3) {
      // A charge printed under the table without a code ("Disbursement Advancement Fee ... 10.32").
      rows.push({ page: l.page, y: l.y, code: "", net: amounts[0], parts: [{ y: l.y, text: dash(desc) }] });
      continue;
    }
    const text = words(l.items.filter((it) => it.x >= descFrom && it.x < descTo));
    if (text) loose.push({ page: l.page, y: l.y, text });
  }
  for (const f of loose) {
    let best: Row | null = null;
    for (const r of rows) if (r.code && r.page === f.page && Math.abs(r.y - f.y) <= ROW_REACH && (!best || Math.abs(r.y - f.y) < Math.abs(best.y - f.y))) best = r;
    if (best) best.parts.push(f);
  }

  const lines = rows.map((r) => {
    const desc = dash(joinWrapped(r.parts.sort((a, b) => b.y - a.y).map((p) => dash(p.text)).filter(Boolean))) || r.code;
    const line = toChargeLine({ ship: s, page: r.page, desc, net: r.net }, invoice);
    if (r.code) {
      line.chargeCode = r.code;
      line.raw["Charge Code"] = r.code;
    }
    return line;
  });
  if (!lines.length) warnings.push("No charge lines found in this PDF. The layout may differ from the UPS Supply Chain Solutions invoice layout this reader expects.");
  warnings.push(...totalsWarnings(lines, invoice.total));
  return { kind: "ups-scs-freight", lines, warnings, invoice };
}
