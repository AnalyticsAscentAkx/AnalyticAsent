'use client'

// Reads the text of a PDF invoice in the browser tab, as positioned items per page, for the engine's PDF
// readers. pdf.js is loaded only when a PDF is dropped, so the CSV path pays nothing for it. Nothing leaves
// the tab: the file is read from memory and the worker is served from this site.

import type { PdfTextItem } from '@/lib/afterlabel/engine'

/** A PDF this size is far past any one UPS invoice; refuse it rather than freeze the tab. */
export const PDF_MAX_PAGES = 400

export function isPdf(file: File) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

export async function pdfTextItems(file: File): Promise<PdfTextItem[][]> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  try {
    if (doc.numPages > PDF_MAX_PAGES) throw new Error(`This PDF has ${doc.numPages} pages; split it into single invoices.`)
    const pages: PdfTextItem[][] = []
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      const items: PdfTextItem[] = []
      for (const it of content.items) {
        if (!('str' in it) || !it.str.trim()) continue
        // transform is [a, b, c, d, e, f]; e and f are the baseline origin in PDF units, y growing upward.
        items.push({ str: it.str, x: it.transform[4], y: it.transform[5], width: it.width })
      }
      pages.push(items)
      page.cleanup()
    }
    return pages
  } finally {
    await task.destroy()
  }
}
