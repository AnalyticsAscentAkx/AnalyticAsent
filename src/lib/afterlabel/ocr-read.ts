'use client'

// On-device text recognition for scanned PDF invoices. Only runs when the visitor chooses it for a PDF with no
// text layer. The model (Florence-2 base, ONNX) downloads once from Hugging Face and the browser caches it; the
// page images are made and read in this tab and nothing about the file leaves it. The model runs in a Web Worker
// (./ocr.worker.ts), which is only started on that choice, so nobody else downloads the library. The pure half
// (tiles, regions to text items) is ./ocr.ts.

import type { PdfTextItem } from '@/lib/afterlabel/engine'

import { planTiles, regionsToItems, type OcrRegion, type Tile } from './ocr'

/** More pages than this would take too long to read in a tab; the visitor is asked to split the PDF. */
export const OCR_MAX_PAGES = 30
/** Pages are drawn at 300 dpi: tested on a 200 dpi scan, lower lost digits in amounts and tracking numbers. */
const SCALE = 300 / 72
/** Florence-2 reads a 768 pixel square; tiles of that size are read at full detail. */
const TILE = 768

export type OcrDevice = 'webgpu'

export type OcrProgress =
  | { stage: 'download'; loaded: number; total: number }
  | { stage: 'read'; page: number; pages: number }

type Reply =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready'; device: OcrDevice }
  | { type: 'regions'; id: number; labels: string[]; quads: number[][] }
  | { type: 'error'; id?: number; message: string }

interface Model {
  device: OcrDevice
  read(rgba: Uint8ClampedArray, side: number): Promise<{ labels: string[]; quads: number[][] }>
}

let starting: Promise<Model> | null = null
let onDownload: (p: OcrProgress) => void = () => {}

function start(): Promise<Model> {
  if (starting) return starting
  starting = new Promise<Model>((resolve, reject) => {
    const worker = new Worker(new URL('./ocr.worker.ts', import.meta.url), { type: 'module' })
    const waiting = new Map<number, { resolve: (r: { labels: string[]; quads: number[][] }) => void; reject: (e: Error) => void }>()
    let next = 0
    const fail = (message: string) => {
      starting = null
      worker.terminate()
      reject(new Error(message))
      for (const w of waiting.values()) w.reject(new Error(message))
      waiting.clear()
    }
    worker.onerror = (e) => fail(e.message || 'Text recognition could not start in this browser.')
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const m = e.data
      if (m.type === 'progress') onDownload({ stage: 'download', loaded: m.loaded, total: m.total })
      else if (m.type === 'ready')
        resolve({
          device: m.device,
          read: (rgba, side) =>
            new Promise((res, rej) => {
              const id = next++
              waiting.set(id, { resolve: res, reject: rej })
              worker.postMessage({ type: 'tile', id, rgba, side }, [rgba.buffer])
            }),
        })
      else if (m.type === 'regions') {
        waiting.get(m.id)?.resolve(m)
        waiting.delete(m.id)
      } else if (m.id === undefined) fail(m.message)
      else {
        waiting.get(m.id)?.reject(new Error(m.message))
        waiting.delete(m.id)
      }
    }
    worker.postMessage({ type: 'load' })
  })
  return starting
}

/** One tile drawn onto a white square, so the model does not stretch it. */
function squareTile(page: HTMLCanvasElement, t: Tile): { rgba: Uint8ClampedArray; side: number } {
  const side = Math.max(t.w, t.h)
  const c = document.createElement('canvas')
  c.width = c.height = side
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, side, side)
  ctx.drawImage(page, t.x, t.y, t.w, t.h, 0, 0, t.w, t.h)
  return { rgba: ctx.getImageData(0, 0, side, side).data, side }
}

/**
 * Reads the given pages (0-based) of a PDF with the model and returns their text items in PDF coordinates, in the
 * order asked. Loads the model on first use.
 */
export async function ocrPages(file: File, pageIndices: number[], onProgress: (p: OcrProgress) => void): Promise<{ pages: PdfTextItem[][]; device: OcrDevice }> {
  if (pageIndices.length > OCR_MAX_PAGES)
    throw new Error(`This scanned PDF has ${pageIndices.length} pages to read; split it into files of up to ${OCR_MAX_PAGES} pages.`)
  onDownload = onProgress
  const model = await start()
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  try {
    const out: PdfTextItem[][] = []
    for (const [n, index] of pageIndices.entries()) {
      onProgress({ stage: 'read', page: n + 1, pages: pageIndices.length })
      const page = await doc.getPage(index + 1)
      const viewport = page.getViewport({ scale: SCALE })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvas, canvasContext: ctx, viewport }).promise
      const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      const grey = new Uint8Array(canvas.width * canvas.height)
      for (let i = 0; i < grey.length; i++) grey[i] = (rgba[i * 4] * 299 + rgba[i * 4 + 1] * 587 + rgba[i * 4 + 2] * 114) / 1000
      const regions: OcrRegion[] = []
      for (const t of planTiles(grey, canvas.width, canvas.height, TILE)) {
        const sq = squareTile(canvas, t)
        const r = await model.read(sq.rgba, sq.side)
        r.labels.forEach((text, i) => regions.push({ text, quad: r.quads[i].map((v, k) => v + (k % 2 ? t.y : t.x)) }))
      }
      out.push(regionsToItems(regions, (x, y) => viewport.convertToPdfPoint(x, y) as [number, number]))
      page.cleanup()
    }
    return { pages: out, device: model.device }
  } finally {
    await task.destroy()
  }
}
