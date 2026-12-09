import { db } from '@/lib/db'
import { readCapped, sameSite } from '@/lib/request'
import { CONTRIBUTE_MAX_BYTES, validContribution } from '@/lib/afterlabel/contribute'

// Opt-in Afterlabel contributions (client: src/lib/afterlabel/contribute.ts, sent only after the visitor ticks
// the box and presses Send).
//
// Accepts {id, chunk, source, consent, engine, lines} and nothing else. Every line must carry exactly the
// allowlisted ChargeLine fields, the engine's bucket, and one-way codes in place of identifiers; any other key,
// any value outside its type or length, more than 5,000 lines, and any body over 2 MB is refused. A good chunk is
// one row in the D1 table contributions. Nothing about the request is stored: no IP, no user agent, no headers.
//
// 204 on success, 400 on a bad body, 403 from another site, 413 too large, 503 when no database is bound,
// 502 when the insert fails.

export const runtime = 'edge'

const status = (s: number) => new Response(null, { status: s })

export async function POST(request: Request) {
  if (!sameSite(request)) return status(403)
  const raw = await readCapped(request, CONTRIBUTE_MAX_BYTES)
  if (raw === null) return status(413)

  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return status(400)
  }
  const c = validContribution(body)
  if (!c) return status(400)

  const d = db()
  if (!d) return status(503)
  try {
    await d
      .prepare(
        'INSERT INTO contributions (contribution_id, received_at, chunk, source, consent_version, engine, line_count, lines_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(c.id, new Date().toISOString(), c.chunk, c.source, c.consent, c.engine, c.lines.length, JSON.stringify(c.lines))
      .run()
  } catch (err) {
    console.error('contribution store failed:', err)
    return status(502)
  }
  return status(204)
}
