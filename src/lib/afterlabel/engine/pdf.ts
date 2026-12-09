// Synced from afterlabel packages/engine/src/pdf.ts at 85f3d10eac1c51e90043621aa36dffc2c8300552 (2026-12-09). Do not edit here: change it in the afterlabel repo and run scripts/sync-afterlabel.sh.
/* eslint-disable */
import { emptyHeader, pageCount, pdfLines, type PdfKind, type PdfParseResult, type PdfTextItem } from "./pdf-text";
import { SCS_RE, parseScsPdf } from "./scs-pdf";
import { UPS_TRACKING_RE, parseUpsPdf } from "./ups-pdf";

/** Which reader fits this PDF's text. "unknown" when none does. */
export function detectPdfKind(pages: PdfTextItem[][]): PdfKind {
  try {
    const text = pdfLines(pages).map((l) => l.text).join("\n");
    // SCS first: a freight invoice could quote a parcel tracking number, never the reverse.
    if (SCS_RE.test(text)) return "ups-scs-freight";
    if (UPS_TRACKING_RE.test(text) && /\bUPS\b|United Parcel Service/i.test(text)) return "ups-small-package";
  } catch {
    // fall through: an unreadable input is an unknown layout
  }
  return "unknown";
}

/** One entry point for every PDF invoice: detects the layout, then reads it. Never throws. */
export function parsePdfInvoice(pages: PdfTextItem[][]): PdfParseResult {
  const kind = detectPdfKind(pages);
  if (kind === "ups-small-package") return parseUpsPdf(pages);
  if (kind === "ups-scs-freight") return parseScsPdf(pages);
  return {
    kind, lines: [], invoice: emptyHeader(pageCount(pages)),
    warnings: ["This PDF is not a UPS invoice layout Afterlabel can read yet. Try the CSV download from UPS Billing Center."],
  };
}
