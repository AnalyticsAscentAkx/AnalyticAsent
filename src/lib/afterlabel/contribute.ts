// Opt-in contributions: a visitor may send the charge lines of their own report to help improve the parsers and
// the savings models. Nothing is sent unless they tick the box and press Send (src/app/afterlabel/Contribute.tsx).
//
// What leaves the browser is built here from an explicit allowlist of ChargeLine fields; `raw` never does. The
// tracking numbers, order references and invoice number are replaced by the first 16 hex characters of
// SHA-256(salt + value), with a random salt made for each contribution and never sent: values still group within
// one contribution, but cannot be reversed or linked to another contribution. The same validator runs in the
// route (src/app/api/contribute/route.ts). Kept free of React and of DOM globals (crypto and fetch are passed in)
// so the node tests can bundle and call it.

import { BUCKET, classifyLine, type ChargeLine } from './engine'

export const CONTRIBUTE_URL = '/api/contribute'
/** Names the wording the visitor agreed to. Bump it when the checkbox text or the field list changes. */
export const CONSENT_VERSION = 'contribute-v1-2026-12-09'
/** The route refuses bodies over this many bytes. A 2,000 line chunk is well under it. */
export const CONTRIBUTE_MAX_BYTES = 2_000_000
/** The route refuses more lines than this in one request. */
export const CONTRIBUTE_MAX_LINES = 5_000
/** The browser splits a report into requests of at most this many lines, sharing one contribution id. */
export const CONTRIBUTE_CHUNK_LINES = 2_000
/** A report larger than chunks * chunk size is far past any one upload; the route refuses a higher chunk index. */
export const CONTRIBUTE_MAX_CHUNKS = 100

/** Where the lines came from: the CSV layout, the PDF layout, or a PDF read with on-device text recognition. */
export const CONTRIBUTE_SOURCES = [
  'csv-billing-250',
  'csv-billing-270',
  'csv-summary-32',
  'csv-freeform',
  'pdf-ups-small-package',
  'pdf-ups-scs-freight',
  'ocr-ups-small-package',
  'ocr-ups-scs-freight',
] as const
export type ContributeSource = (typeof CONTRIBUTE_SOURCES)[number]

/** Text fields sent as they are, with their length caps. */
const TEXT_FIELDS = {
  invoiceDate: 32,
  chargeCategory: 32,
  chargeCode: 32,
  chargeClassification: 32,
  description: 200,
  zone: 32,
  serviceLevel: 100,
} as const
const NUMBER_FIELDS = ['net', 'enteredWeight', 'billedWeight'] as const
/** Identifiers replaced by one-way codes. */
const HASHED_FIELDS = ['invoiceId', 'trackingNo', 'leadTrackingNo'] as const
const MAX_REFS = 8
const MAX_ABS = 10_000_000

/** Every key a sent line may carry, in the order shown to the visitor. */
export const CONTRIBUTE_FIELDS = [
  'carrier',
  'invoiceDate',
  'chargeCategory',
  'chargeCode',
  'chargeClassification',
  'description',
  'net',
  'enteredWeight',
  'billedWeight',
  'zone',
  'serviceLevel',
  'freight',
  'bucket',
  'invoiceId',
  'trackingNo',
  'leadTrackingNo',
  'refs',
] as const
const OPTIONAL = new Set<string>(['chargeClassification', 'freight'])

export interface ContributedLine {
  carrier: 'UPS'
  invoiceDate: string
  chargeCategory: string
  chargeCode: string
  chargeClassification?: string
  description: string
  net: number
  enteredWeight: number
  billedWeight: number
  zone: string
  serviceLevel: string
  freight?: boolean
  bucket: string
  /** One-way codes: 16 hex characters, or empty when the invoice had no value. */
  invoiceId: string
  trackingNo: string
  leadTrackingNo: string
  refs: string[]
}

export interface ContributeBody {
  id: string
  chunk: number
  source: ContributeSource
  consent: string
  /** The afterlabel engine commit the site was built with; empty when unknown. */
  engine: string
  lines: ContributedLine[]
}

const BODY_KEYS = ['id', 'chunk', 'source', 'consent', 'engine', 'lines']
const HASH_RE = /^(?:[0-9a-f]{16})?$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const SHA_RE = /^(?:[0-9a-f]{40})?$/
// No control characters in any text field.
const PLAIN_RE = /^[^\u0000-\u001f\u007f]*$/
const BUCKETS = new Set<string>(Object.values(BUCKET))

type Subtle = Pick<SubtleCrypto, 'digest'>

/** First 16 hex characters of SHA-256(salt + value). An empty value stays empty. */
export async function oneWay(subtle: Subtle, salt: Uint8Array, value: string): Promise<string> {
  if (!value) return ''
  const text = new TextEncoder().encode(value)
  const all = new Uint8Array(salt.length + text.length)
  all.set(salt)
  all.set(text, salt.length)
  const hash = new Uint8Array(await subtle.digest('SHA-256', all))
  return Array.from(hash.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** The lines as sent: allowlisted fields, the engine's bucket, identifiers as one-way codes. */
export async function contributedLines(lines: ChargeLine[], salt: Uint8Array, subtle: Subtle): Promise<ContributedLine[]> {
  const cache = new Map<string, Promise<string>>()
  const code = (v: string) => {
    const key = String(v ?? '').trim()
    if (!cache.has(key)) cache.set(key, oneWay(subtle, salt, key))
    return cache.get(key)!
  }
  const cut = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n)
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-MAX_ABS, Math.min(MAX_ABS, v)) : 0)
  return Promise.all(
    lines.map(async (l) => {
      const out: ContributedLine = {
        carrier: 'UPS',
        invoiceDate: cut(l.invoiceDate, TEXT_FIELDS.invoiceDate),
        chargeCategory: cut(l.chargeCategory, TEXT_FIELDS.chargeCategory),
        chargeCode: cut(l.chargeCode, TEXT_FIELDS.chargeCode),
        description: cut(l.description, TEXT_FIELDS.description),
        net: num(l.net),
        enteredWeight: num(l.enteredWeight),
        billedWeight: num(l.billedWeight),
        zone: cut(l.zone, TEXT_FIELDS.zone),
        serviceLevel: cut(l.serviceLevel, TEXT_FIELDS.serviceLevel),
        bucket: classifyLine(l).bucket,
        invoiceId: await code(l.invoiceId),
        trackingNo: await code(l.trackingNo),
        leadTrackingNo: await code(l.leadTrackingNo),
        refs: await Promise.all((l.refs ?? []).slice(0, MAX_REFS).map(code)),
      }
      if (l.chargeClassification) out.chargeClassification = cut(l.chargeClassification, TEXT_FIELDS.chargeClassification)
      if (l.freight) out.freight = true
      return out
    }),
  )
}

export function chunked<T>(items: T[], size = CONTRIBUTE_CHUNK_LINES): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** The request bodies for one contribution. The salt makes the codes and is in none of the bodies. */
export async function contributionBodies(
  lines: ChargeLine[],
  meta: { source: ContributeSource; engine: string },
  ids: { id: string; salt: Uint8Array },
  subtle: Subtle,
): Promise<ContributeBody[]> {
  const sent = await contributedLines(lines, ids.salt, subtle)
  const engine = SHA_RE.test(meta.engine) ? meta.engine : ''
  return chunked(sent).map((part, chunk) => ({ id: ids.id, chunk, source: meta.source, consent: CONSENT_VERSION, engine, lines: part }))
}

interface ContributeIo {
  crypto: Pick<Crypto, 'getRandomValues' | 'randomUUID'> & { subtle: Subtle }
  fetch: typeof fetch
}

/** Sends one contribution, chunk by chunk. Stops at the first failure. Never throws. */
export async function sendContribution(
  lines: ChargeLine[],
  meta: { source: ContributeSource; engine: string },
  io: ContributeIo,
): Promise<'sent' | 'failed'> {
  try {
    const salt = io.crypto.getRandomValues(new Uint8Array(16))
    const bodies = await contributionBodies(lines, meta, { id: io.crypto.randomUUID(), salt }, io.crypto.subtle)
    for (const b of bodies) {
      const r = await io.fetch(CONTRIBUTE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
        credentials: 'omit',
      })
      if (!r.ok) return 'failed'
    }
    return 'sent'
  } catch {
    return 'failed'
  }
}

// Validation, shared with the route. Anything not on the lists is refused rather than dropped.

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max && PLAIN_RE.test(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MAX_ABS
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function validLine(v: unknown): ContributedLine | null {
  if (!isObj(v)) return null
  const keys = Object.keys(v)
  if (keys.some((k) => !(CONTRIBUTE_FIELDS as readonly string[]).includes(k))) return null
  if (CONTRIBUTE_FIELDS.some((k) => !OPTIONAL.has(k) && !(k in v))) return null
  if (v.carrier !== 'UPS') return null
  for (const [k, max] of Object.entries(TEXT_FIELDS)) if (k in v && !isText(v[k], max)) return null
  for (const k of NUMBER_FIELDS) if (!isNum(v[k])) return null
  for (const k of HASHED_FIELDS) if (typeof v[k] !== 'string' || !HASH_RE.test(v[k] as string)) return null
  if (!Array.isArray(v.refs) || v.refs.length > MAX_REFS || !v.refs.every((r) => typeof r === 'string' && HASH_RE.test(r))) return null
  if ('freight' in v && typeof v.freight !== 'boolean') return null
  if (typeof v.bucket !== 'string' || !BUCKETS.has(v.bucket)) return null
  // Rebuilt from the checked keys, so the stored JSON holds exactly the allowlist.
  const out: Record<string, unknown> = {}
  for (const k of CONTRIBUTE_FIELDS) if (k in v) out[k] = v[k]
  return out as unknown as ContributedLine
}

/** The body when every field is on the lists and within its limits, otherwise null. */
export function validContribution(v: unknown): ContributeBody | null {
  if (!isObj(v)) return null
  if (Object.keys(v).some((k) => !BODY_KEYS.includes(k)) || BODY_KEYS.some((k) => !(k in v))) return null
  if (typeof v.id !== 'string' || !UUID_RE.test(v.id)) return null
  if (!Number.isInteger(v.chunk) || (v.chunk as number) < 0 || (v.chunk as number) >= CONTRIBUTE_MAX_CHUNKS) return null
  if (!(CONTRIBUTE_SOURCES as readonly unknown[]).includes(v.source)) return null
  if (v.consent !== CONSENT_VERSION) return null
  if (typeof v.engine !== 'string' || !SHA_RE.test(v.engine)) return null
  if (!Array.isArray(v.lines) || !v.lines.length || v.lines.length > CONTRIBUTE_MAX_LINES) return null
  const lines: ContributedLine[] = []
  for (const l of v.lines) {
    const ok = validLine(l)
    if (!ok) return null
    lines.push(ok)
  }
  return { id: v.id, chunk: v.chunk as number, source: v.source as ContributeSource, consent: v.consent, engine: v.engine, lines }
}
