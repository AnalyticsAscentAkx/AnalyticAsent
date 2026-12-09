// The text recognition model, run in a Web Worker so the page stays responsive while it reads. Started by
// ./ocr-read.ts, only after the visitor chooses it. WebGPU only: on WebAssembly alone the model took more than four
// minutes on the first page of a three page invoice in Chrome on an M-series Mac (2026-12-09), which is no use in
// a tab, so without WebGPU the load fails with a message saying so.
//
// In:  {type: 'load'}                                  loads the model (downloads it on first use)
//      {type: 'tile', id, rgba, side}                   reads one white-padded square tile
// Out: {type: 'progress', loaded, total} while downloading, {type: 'ready', device: 'webgpu'},
//      {type: 'regions', id, labels, quads}, {type: 'error', id?, message}

import { OCR_NEEDS_WEBGPU } from './ocr'

const OCR_MODEL = 'onnx-community/Florence-2-base-ft'
const TASK = '<OCR_WITH_REGION>'

// The vision encoder and embeddings in half precision, the text model in 4-bit. The 8-bit vision encoder garbled
// digits in testing.
const DTYPE = { embed_tokens: 'fp16', vision_encoder: 'fp16', encoder_model: 'q4', decoder_model_merged: 'q4' } as const
// Size of those files on Hugging Face (2026-12-09); OCR_MODEL_MB in ./ocr.ts rounds it for the page.
const EXPECTED_BYTES = 357.2e6

type Transformers = typeof import('@huggingface/transformers')

interface Processor {
  construct_prompts(t: string): string[]
  (image: unknown, prompts: string[]): Promise<Record<string, unknown>>
  batch_decode(ids: unknown, o: { skip_special_tokens: boolean }): string[]
  post_process_generation(text: string, task: string, size: [number, number]): Record<string, { labels: string[]; quad_boxes: number[][] }>
}
interface Loaded {
  T: Transformers
  model: { generate(o: Record<string, unknown>): Promise<unknown> }
  processor: Processor
}

const post = (m: unknown) => (self as unknown as Worker).postMessage(m)
let loading: Promise<Loaded> | null = null

async function hasWebGpu(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
  if (!gpu) return false
  try {
    return !!(await gpu.requestAdapter())
  } catch {
    return false
  }
}

function load(): Promise<Loaded> {
  if (loading) return loading
  loading = (async () => {
    const T = await import('@huggingface/transformers')
    T.env.allowLocalModels = false
    // The library would otherwise turn the WebAssembly loader into a blob: script, which the CSP does not allow;
    // without its cache it imports the loader straight from cdn.jsdelivr.net, which the CSP lists.
    T.env.useWasmCache = false
    if (!(await hasWebGpu())) throw new Error(OCR_NEEDS_WEBGPU)
    const files = new Map<string, { loaded: number; total: number }>()
    const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status !== 'progress' || !p.file) return
      files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 })
      let loaded = 0
      let total = 0
      for (const f of files.values()) (loaded += f.loaded), (total += f.total)
      post({ type: 'progress', loaded, total: Math.max(total, EXPECTED_BYTES) })
    }
    const [model, processor] = await Promise.all([
      T.Florence2ForConditionalGeneration.from_pretrained(OCR_MODEL, { dtype: DTYPE, device: 'webgpu', progress_callback }),
      T.AutoProcessor.from_pretrained(OCR_MODEL),
    ])
    post({ type: 'ready', device: 'webgpu' })
    return { T, model: model as unknown as Loaded['model'], processor: processor as unknown as Processor }
  })()
  // A failed load (offline, blocked) may be tried again.
  loading.catch(() => (loading = null))
  return loading
}

async function read(L: Loaded, rgba: Uint8ClampedArray, side: number) {
  const image = new L.T.RawImage(rgba, side, side, 4)
  const inputs = await L.processor(image, L.processor.construct_prompts(TASK))
  const ids = await L.model.generate({ ...inputs, max_new_tokens: 1024, num_beams: 1, do_sample: false })
  const text = L.processor.batch_decode(ids, { skip_special_tokens: false })[0]
  const r = L.processor.post_process_generation(text, TASK, [side, side])[TASK]
  return { labels: r.labels, quads: r.quad_boxes }
}

self.onmessage = async (e: MessageEvent<{ type: 'load' } | { type: 'tile'; id: number; rgba: Uint8ClampedArray; side: number }>) => {
  const m = e.data
  try {
    if (m.type === 'load') await load()
    else post({ type: 'regions', id: m.id, ...(await read(await load(), m.rgba, m.side)) })
  } catch (err) {
    post({ type: 'error', id: m.type === 'tile' ? m.id : undefined, message: err instanceof Error ? err.message : String(err) })
  }
}
