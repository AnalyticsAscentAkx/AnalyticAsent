// Synced from afterlabel packages/engine/src/ups-pdf.ts at c72a9a6e02d1f13e6b5b93d2e99bcf3ba6564a66 (2026-12-09). Do not edit here: change it in the afterlabel repo and run scripts/sync-afterlabel.sh.
/* eslint-disable */
import type { ChargeLine } from "./types";
import {
  PAGE_LINE_RE, PII_BLOCK_LINES, PII_LABELS, TOTAL_LINE_RE, cutPii, emptyHeader, findCurrency, findFirst, findTotal,
  isoDate, labelledFields, pageCount, pdfLines, totalsWarnings, trailingAmounts, weight,
  type Label, type PdfLine, type PdfParseResult, type PdfTextItem,
} from "./pdf-text";

// Reader for the UPS small-package invoice PDF (Billing Center download). Built from the public
// description of the layout, not from a real file: see docs/PLAN.md for what to confirm first.
//
// Expected shape, per detail section (Outbound, Returns, Adjustments & Other Charges...):
//   <date> <tracking 1Z...> <service> [amounts]      starts a shipment (no date: a package of it)
//   Zone: / Entered Weight: / Billed Weight: / 1st Ref: / 2nd Ref: / Lead Shipment:   labelled lines
//   <charge description> <published> [incentive] <billed>   net is the rightmost amount
// A shipment carries on across a page break until the next tracking line or section header.

/** UPS tracking number, printed with or without spaces. Spaces only, so it never spans lines. */
export const UPS_TRACKING_RE = /\b1Z(?: ?[0-9A-Z]){16}\b/;
const DATE_TOKEN_RE = /^\d{1,2}\/\d{1,2}(?:\/\d{2,4})?$/;

/** Detail section headers and the charge category each one implies. First match wins. */
export const UPS_PDF_SECTIONS: [RegExp, string][] = [
  [/^(?:adjustments?|shipping charge corrections?|address corrections?|corrections)\b/i, "ADJ"],
  [/^returns?\b/i, "RTN"],
  [/^(?:other charges|miscellaneous)\b/i, "MIS"],
  [/^(?:outbound|inbound|import|export|third party)\b/i, "SHP"],
];

/** Charge words that end a personal data block early: an address line never ends with these and money. */
export const KNOWN_CHARGE_RE = /transportation|freight|ground|air|express|saver|standard|surcharge|charge|\bfee\b|correction|credit|adjustment|handling|residential|delivery area|duty|duties|tax|vat|brokerage|security|service/i;

const SHIPMENT_LABELS: Label[] = [
  { key: "zone", src: "zone" },
  { key: "entered", src: "entered weight|entered wt\\.?" },
  { key: "billed", src: "billed weight|billed wt\\.?" },
  { key: "ref1", src: "1st ref(?:erence)?|ref(?:erence)? ?(?:no\\.? ?)?1" },
  { key: "ref2", src: "2nd ref(?:erence)?|ref(?:erence)? ?(?:no\\.? ?)?2" },
  { key: "lead", src: "lead shipment(?: number| no\\.?)?" },
  { key: "service", src: "service" },
  ...PII_LABELS,
];

interface Shipment {
  tracking: string;
  lead: string;
  date: string;
  service: string;
  zone: string;
  entered: number;
  billed: number;
  refs: [string, string];
}

interface Pending {
  ship: Shipment | null;
  section: string;
  page: number;
  desc: string;
  amounts: number[];
}

const compact = (s: string) => s.replace(/\s/g, "");

function sectionOf(text: string): string | null {
  const t = text.replace(/^delivery service invoice\s*[-:>]?\s*/i, "");
  if (t.length > 60) return null;
  for (const [re, cat] of UPS_PDF_SECTIONS) if (re.test(t)) return cat;
  return null;
}

function applyFields(s: Shipment, f: Record<string, string>) {
  if (f.zone) s.zone = f.zone.split(" ")[0];
  if (f.entered) s.entered = weight(f.entered);
  if (f.billed) s.billed = weight(f.billed);
  if ("ref1" in f) s.refs[0] = f.ref1;
  if ("ref2" in f) s.refs[1] = f.ref2;
  if (f.service) s.service = f.service;
  const lead = UPS_TRACKING_RE.exec(f.lead ?? "");
  if (lead) s.lead = compact(lead[0]);
}

/** Header fields of a small-package invoice. Labels may or may not carry a colon. */
export function upsPdfHeader(lines: PdfLine[], pages: number) {
  const date = findFirst(lines, /\binvoice date\s*:?\s*(\S+)/i);
  return {
    ...emptyHeader(pages),
    invoiceNumber: findFirst(lines, /\binvoice (?:number|no\.?)\s*:?\s*([A-Z0-9-]{4,})/i),
    invoiceDate: isoDate(date, "mdy"),
    accountNumber: findFirst(lines, /\b(?:shipper|account) (?:number|no\.?)\s*:?\s*([A-Z0-9]{4,})/i),
    currency: findCurrency(lines),
    total: findTotal(lines),
  };
}

/** Reads a UPS small-package invoice PDF into charge lines. Never throws. */
export function parseUpsPdf(pages: PdfTextItem[][]): PdfParseResult {
  const n = pageCount(pages);
  try {
    return readUpsPdf(pdfLines(pages), n);
  } catch (e) {
    return { kind: "ups-small-package", lines: [], warnings: [`Could not read this PDF (${(e as Error)?.name ?? "error"}).`], invoice: emptyHeader(n) };
  }
}

function readUpsPdf(all: PdfLine[], pages: number): PdfParseResult {
  const invoice = upsPdfHeader(all, pages);
  const year = invoice.invoiceDate.slice(0, 4);
  const pending: Pending[] = [];
  let section = "";
  let cur: Shipment | null = null;
  let pii = 0;
  let skipped = 0;

  for (const line of all) {
    // Privacy: everything from a personal data label to the end of the line is dropped here,
    // and the address lines that follow it are skipped below.
    const cut = cutPii(line.text);
    const text = cut.text;
    if (cut.hit) pii = PII_BLOCK_LINES;
    if (!text || PAGE_LINE_RE.test(text) || TOTAL_LINE_RE.test(text)) continue;
    const { desc, amounts } = trailingAmounts(text);

    const sec = amounts.length ? null : sectionOf(text);
    if (sec) { section = sec; cur = null; pii = 0; continue; }

    const trk = UPS_TRACKING_RE.exec(text);
    if (trk && !/^lead shipment/i.test(text)) {
      pii = 0;
      if (!section) section = "SHP";
      const tracking = compact(trk[0]);
      const before = desc.slice(0, desc.indexOf(trk[0])).trim().split(" ").filter(Boolean);
      const dateTok = before.find((t) => DATE_TOKEN_RE.test(t)) ?? "";
      const after = desc.slice(desc.indexOf(trk[0]) + trk[0].length);
      const { head, fields } = labelledFields(after, SHIPMENT_LABELS);
      const prev = cur;
      let ship: Shipment;
      if (prev && tracking === prev.tracking) {
        // Same tracking again, e.g. repeated after a page break: keep the shipment.
        ship = prev;
      } else if (prev && !dateTok) {
        // A further package of a multi-package shipment: lead, refs, date and service carry over.
        ship = { ...prev, tracking, entered: 0, billed: 0, refs: [prev.refs[0], prev.refs[1]] };
      } else {
        const d = dateTok.split("/").length === 2 && year ? `${dateTok}/${year}` : dateTok;
        ship = { tracking, lead: tracking, date: isoDate(d, "mdy"), service: "", zone: "", entered: 0, billed: 0, refs: ["", ""] };
      }
      cur = ship;
      const svc = head.replace(/^package\b\s*/i, "").trim();
      if (svc) ship.service = svc;
      applyFields(ship, fields);
      if (amounts.length) pending.push({ ship, section, page: line.page, desc: svc || "Transportation", amounts });
      continue;
    }

    const { fields } = labelledFields(text, SHIPMENT_LABELS);
    const known = Object.keys(fields).filter((k) => k !== "pii");
    if (!amounts.length && known.length) {
      pii = 0;
      if (cur) applyFields(cur, fields);
      continue;
    }

    if (pii > 0) {
      if (!(amounts.length && desc && KNOWN_CHARGE_RE.test(desc))) { pii--; continue; }
      pii = 0;
    }
    if (!amounts.length || !desc) continue;
    if (cur) pending.push({ ship: cur, section, page: line.page, desc, amounts });
    else if (section === "MIS") pending.push({ ship: null, section, page: line.page, desc, amounts });
    else if (section) skipped++;
  }

  const lines = pending.map((p) => toChargeLine(p, invoice.invoiceNumber, invoice.invoiceDate));
  const warnings: string[] = [];
  if (!lines.length) warnings.push("No charge lines found in this PDF. The layout may differ from the UPS invoice layout this reader expects.");
  if (skipped) warnings.push(`${skipped} line(s) with amounts in a detail section had no tracking number and were not read.`);
  warnings.push(...totalsWarnings(lines, invoice.total));
  return { kind: "ups-small-package", lines, warnings, invoice };
}

function toChargeLine(p: Pending, invoiceId: string, invoiceDate: string): ChargeLine {
  const s = p.ship;
  // Privacy: raw holds only fields the reader recognised, never a whole printed line.
  const raw: Record<string, string> = { Page: String(p.page), Section: p.section, "Charge Description": p.desc };
  if (p.amounts.length > 1) raw["Published Charge"] = p.amounts[0].toFixed(2);
  if (p.amounts.length > 2) raw["Incentive Credit"] = p.amounts[1].toFixed(2);
  raw["Billed Charge"] = p.amounts[p.amounts.length - 1].toFixed(2);
  return {
    carrier: "UPS",
    invoiceId,
    invoiceDate: s?.date || invoiceDate,
    trackingNo: s?.tracking ?? "",
    leadTrackingNo: s?.lead ?? "",
    refs: s ? [...s.refs] : ["", ""],
    chargeCategory: p.section,
    chargeCode: "",
    chargeClassification: "",
    description: p.desc,
    net: p.amounts[p.amounts.length - 1],
    enteredWeight: s?.entered ?? 0,
    billedWeight: s?.billed ?? 0,
    zone: s?.zone ?? "",
    serviceLevel: s?.service ?? "",
    raw,
  };
}
