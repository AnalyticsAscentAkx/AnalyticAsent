// The pure half of on-device text recognition for scanned PDF invoices: which pages need it, how a rendered page
// is cut into tiles for the model, and how the model's regions become the PdfTextItems the engine's PDF readers
// take. The browser half (pdf.js rendering, the model) is src/lib/afterlabel/ocr-read.ts. Kept free of React
// and of DOM globals so the node tests can bundle and call it.

import type { PdfTextItem } from './engine'

/** Download size in MB of the text recognition model files (ocr-read.ts), as the page states it. */
export const OCR_MODEL_MB = 360

/** Shown instead of the offer, or as the error, when the browser has no WebGPU (ocr.worker.ts says why). */
export const OCR_NEEDS_WEBGPU =
  'Text recognition needs a browser with WebGPU, such as a recent Chrome, Edge or Safari. The CSV from UPS Billing Center always works.'

/** A page with fewer text items than this holding a letter or digit is treated as an image. */
export const SCANNED_MAX_ITEMS = 3

const meaningful = (it: PdfTextItem) => /[0-9A-Za-z]/.test(it.str)

/** Indices of the pages that carry no real text layer. */
export function imageOnlyPages(pages: PdfTextItem[][]): number[] {
  const out: number[] = []
  pages.forEach((p, i) => {
    if (p.filter(meaningful).length < SCANNED_MAX_ITEMS) out.push(i)
  })
  return out
}

/** A PDF is scanned when at least half its pages are images. */
export function isScanned(pages: PdfTextItem[][]): boolean {
  const n = imageOnlyPages(pages).length
  return n > 0 && n * 2 >= pages.length
}

/** One tile of a rendered page, in canvas pixels from the top left. */
export interface Tile {
  x: number
  y: number
  w: number
  h: number
}

/** A pixel darker than this (0 to 255) counts as ink. */
export const INK_LEVEL = 160

/**
 * Splits 0..ink.length into runs of at most max, cutting where ink[i] is 0 (no ink across the band) so no word is
 * cut in half. The cut goes in the middle of the last blank stretch of at least minGap past a third of the run
 * (the gap between letters is narrower than that); with no such stretch, the run is cut at max.
 */
export function splitAtBlanks(ink: ArrayLike<number>, max: number, minGap = Math.ceil(max / 40)): [number, number][] {
  const out: [number, number][] = []
  const n = ink.length
  let start = 0
  while (start < n) {
    if (n - start <= max) {
      out.push([start, n])
      break
    }
    let end = start + max
    for (let i = start + max - 1; i > start + max / 3; i--) {
      if (ink[i]) continue
      let j = i
      while (j > start + max / 3 && !ink[j - 1]) j--
      if (i - j + 1 < minGap) {
        i = j
        continue
      }
      end = Math.round((i + j + 1) / 2)
      break
    }
    out.push([start, end])
    start = end
  }
  // Runs with no ink at all are left out.
  return out.filter(([a, b]) => Array.from({ length: b - a }, (_, k) => ink[a + k]).some(Boolean))
}

/**
 * Plans the tiles for one page from its grey levels (one byte per pixel, row by row): bands of at most bandRows
 * rows cut between printed lines, then each band cut into pieces of at most size columns between words. Each tile is
 * read at the model's own resolution, so small print keeps its detail.
 */
export function planTiles(grey: ArrayLike<number>, width: number, height: number, size: number, bandRows = size / 2): Tile[] {
  const rowInk = new Uint8Array(height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (grey[y * width + x] < INK_LEVEL) {
        rowInk[y] = 1
        break
      }
  const tiles: Tile[] = []
  // Short bands (a few printed lines) are more likely to have a clear gap between columns to cut at. The gap
  // between two printed lines is narrow, so any blank row will do.
  for (const [y0, y1] of splitAtBlanks(rowInk, bandRows, 2)) {
    const colInk = new Uint8Array(width)
    for (let y = y0; y < y1; y++) for (let x = 0; x < width; x++) if (grey[y * width + x] < INK_LEVEL) colInk[x] = 1
    for (const [x0, x1] of splitAtBlanks(colInk, size)) tiles.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 })
  }
  return tiles
}

/** A region the model read: its text and its quad box (x1, y1 ... x4, y4) in canvas pixels of the whole page. */
export interface OcrRegion {
  text: string
  quad: number[]
}

/** Canvas pixel (top left origin) to PDF user space (y up). pdf.js viewport.convertToPdfPoint in the browser. */
export type ToPdf = (x: number, y: number) => [number, number]

/** Converts regions to text items: x at the left edge, y at the bottom of the box (the baseline, near enough). */
export function regionsToItems(regions: OcrRegion[], toPdf: ToPdf): PdfTextItem[] {
  const items: (PdfTextItem & { top: number; bottom: number })[] = []
  for (const r of regions) {
    const str = fixTracking(r.text.replace(/\s+/g, ' ').trim())
    if (!str || r.quad.length !== 8 || !r.quad.every(Number.isFinite)) continue
    const xs = [r.quad[0], r.quad[2], r.quad[4], r.quad[6]]
    const ys = [r.quad[1], r.quad[3], r.quad[5], r.quad[7]]
    const [left, bottom] = toPdf(Math.min(...xs), Math.max(...ys))
    const [right, top] = toPdf(Math.max(...xs), Math.min(...ys))
    items.push({ str, x: Math.min(left, right), y: Math.min(bottom, top), width: Math.abs(right - left), top: Math.max(bottom, top), bottom: Math.min(bottom, top) })
  }
  return snapRows(items).map(({ str, x, y, width }) => ({ str, x, y, width }))
}

/**
 * Boxes the model draws around words on one printed line rarely share a bottom edge to within the engine's line
 * tolerance (2 points). Items whose vertical centres lie within half the line's height of the row's first item
 * are given that row's lowest bottom, so the engine groups them as one line.
 */
function snapRows<T extends PdfTextItem & { top: number; bottom: number }>(items: T[]): T[] {
  const sorted = [...items].sort((a, b) => b.top + b.bottom - (a.top + a.bottom))
  const out: T[] = []
  let row: T[] = []
  let centre = 0
  let half = 0
  const flush = () => {
    const y = Math.min(...row.map((i) => i.bottom))
    for (const i of row) out.push({ ...i, y })
    row = []
  }
  for (const it of sorted) {
    const c = (it.top + it.bottom) / 2
    if (row.length && Math.abs(c - centre) > half) flush()
    if (!row.length) (centre = c), (half = Math.max(1, (it.top - it.bottom) / 2))
    row.push(it)
  }
  if (row.length) flush()
  return out
}

// "1Z" or a common misreading of it at the start of a token, then the rest of the text on that item.
const TRACKING_RE = /(^|\s)(?:12|1|I|l)Z((?: ?[0-9A-Za-z]+)+)/g

/**
 * Text recognition misreads UPS tracking numbers in two common ways: "1Z" read as "12Z" or "IZ", and a run of
 * repeated characters (the zeros in 1Z...10000011) read one character long or short. Both make the engine miss the
 * shipment and every charge under it. A token that starts like a tracking number and carries 15 to 17 characters
 * after "1Z" is rewritten with the "1Z" prefix, upper case, and, when it is one off, the longest run of three or
 * more repeated characters shortened or lengthened by one. Anything else is left as read.
 */
export function fixTracking(text: string): string {
  return text.replace(TRACKING_RE, (m, lead: string, rest: string) => {
    // Groups after the first must hold a digit, so a following word ("Ground") is not taken in.
    const groups = rest.trim().split(' ')
    let take = 1
    let len = groups[0].length
    while (take < groups.length && /\d/.test(groups[take]) && len + groups[take].length <= 18) len += groups[take++].length
    const fixed = oneOff(groups.slice(0, take).join('').toUpperCase())
    if (!fixed) return m
    const tail = groups.slice(take).join(' ')
    return `${lead}1Z${fixed}${tail ? ' ' + tail : ''}`
  })
}

/** The 16 characters after "1Z", repaired by one in the longest repeated run when one off; null when not possible. */
function oneOff(s: string): string | null {
  if (s.length === 16) return s
  if (s.length !== 15 && s.length !== 17) return null
  let best = { at: -1, len: 0 }
  for (let i = 0; i < s.length; ) {
    let j = i
    while (j < s.length && s[j] === s[i]) j++
    if (j - i > best.len) best = { at: i, len: j - i }
    i = j
  }
  if (best.len < 3) return null
  return s.length === 17 ? s.slice(0, best.at) + s.slice(best.at + 1) : s.slice(0, best.at) + s[best.at] + s.slice(best.at)
}
