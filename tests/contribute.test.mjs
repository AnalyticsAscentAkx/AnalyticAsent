// Opt-in Afterlabel contributions: the browser builds lines from an allowlist with one-way codes for identifiers,
// splits large reports into chunks, and /api/contribute refuses anything off the lists and stores nothing about
// the request.
import { webcrypto } from 'crypto'

import { ok, eq, section, report } from './assert.mjs'

const { POST } = await import('./.build/contribute-route.mjs')
const AL = await import('./.build/afterlabel.mjs')
const E = AL.engine
const subtle = webcrypto.subtle

const d = E.generateSynthetic({ seed: E.SYNTHETIC_DEFAULT_SEED })
const LINES = E.parseUps(E.parseCSV(d.ups)).lines
const SALT_A = new Uint8Array(16).fill(7)
const SALT_B = new Uint8Array(16).fill(9)
const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'
const SHA = 'a'.repeat(40)

section('payload builder')
const sent = await AL.contributedLines(LINES, SALT_A, subtle)
eq('one sent line per charge line', sent.length, LINES.length)
eq('every line carries only allowlisted keys', [...new Set(sent.flatMap((l) => Object.keys(l)))].filter((k) => !AL.CONTRIBUTE_FIELDS.includes(k)), [])
ok('no raw on any line', sent.every((l) => !('raw' in l)))
const json = JSON.stringify(sent)
const ids = LINES.flatMap((l) => [l.trackingNo, l.leadTrackingNo, l.invoiceId, ...l.refs]).filter((v) => v && v.length > 3)
ok('the synthetic file has identifiers to hide', ids.length > 100, String(ids.length))
// Quoted, so a short order number found by chance inside a hex code does not count.
eq('no tracking number, reference or invoice number appears in readable form', ids.filter((v) => json.includes(JSON.stringify(v))).length, 0)
eq('no tracking number appears anywhere in the text', LINES.filter((l) => l.trackingNo && json.includes(l.trackingNo)).length, 0)
const rawVals = LINES.flatMap((l) => Object.entries(l.raw)).filter(([k, v]) => /name|address|city|postal|zip|recipient|consignee/i.test(k) && v)
eq('no recipient values in what is sent', rawVals.filter(([, v]) => json.includes(JSON.stringify(v))).length, 0)
ok('identifiers are 16 hex characters or empty', sent.every((l) => [l.trackingNo, l.leadTrackingNo, l.invoiceId, ...l.refs].every((v) => /^(?:[0-9a-f]{16})?$/.test(v))))
eq('bucket is the engine classification', sent.slice(0, 20).map((l) => l.bucket), LINES.slice(0, 20).map((l) => E.classifyLine(l).bucket))
eq('amounts are kept', sent.reduce((a, l) => a + l.net, 0).toFixed(2), LINES.reduce((a, l) => a + l.net, 0).toFixed(2))
const sameTrack = LINES.findIndex((l, i) => i > 0 && l.trackingNo && l.trackingNo === LINES[0].trackingNo)
ok('the same tracking number gets the same code within one contribution', sameTrack > 0 && sent[sameTrack].trackingNo === sent[0].trackingNo)
const again = await AL.contributedLines(LINES.slice(0, 5), SALT_A, subtle)
eq('same input and same salt give the same codes', again.map((l) => l.trackingNo), sent.slice(0, 5).map((l) => l.trackingNo))
const other = await AL.contributedLines(LINES.slice(0, 5), SALT_B, subtle)
ok('a different salt gives different codes', other.every((l, i) => l.trackingNo !== sent[i].trackingNo))
eq('oneWay leaves an empty value empty', await AL.oneWay(subtle, SALT_A, ''), '')
const expect = Buffer.from(await subtle.digest('SHA-256', Buffer.concat([Buffer.from(SALT_A), Buffer.from('1Z999')]))).toString('hex').slice(0, 16)
eq('oneWay is the first 16 hex of SHA-256(salt + value)', await AL.oneWay(subtle, SALT_A, '1Z999'), expect)
const odd = await AL.contributedLines([{ ...LINES[0], description: 'x'.repeat(300) + '\n', net: Infinity, raw: { 'Receiver Name': 'Pat' } }], SALT_A, subtle)
eq('long text is cut, non-finite numbers become 0', [odd[0].description.length, odd[0].net], [200, 0])

section('chunking')
eq('chunks of 2,000', AL.chunked(Array.from({ length: 4501 }, (_, i) => i)).map((c) => c.length), [2000, 2000, 501])
eq('no chunk for nothing', AL.chunked([]).length, 0)
const many = Array.from({ length: 2600 }, (_, i) => LINES[i % LINES.length])
const bodies = await AL.contributionBodies(many, { source: 'csv-billing-250', engine: SHA }, { id: ID, salt: SALT_A }, subtle)
eq('a 2,600 line report is two bodies', bodies.map((b) => b.lines.length), [2000, 600])
eq('the bodies share one id and count up', bodies.map((b) => [b.id, b.chunk]), [[ID, 0], [ID, 1]])
eq('body keys', Object.keys(bodies[0]).sort(), ['chunk', 'consent', 'engine', 'id', 'lines', 'source'])
ok('the salt is in no body', bodies.every((b) => !JSON.stringify(b).includes('salt')))
eq('a bad engine value is sent as empty', (await AL.contributionBodies(LINES.slice(0, 1), { source: 'csv-freeform', engine: 'x' }, { id: ID, salt: SALT_A }, subtle))[0].engine, '')

const posted = []
const io = {
  crypto: { getRandomValues: (a) => webcrypto.getRandomValues(a), randomUUID: () => ID, subtle },
  fetch: async (url, init) => (posted.push({ url, init }), { ok: true }),
}
eq('sendContribution posts each chunk', [await AL.sendContribution(many, { source: 'csv-billing-250', engine: SHA }, io), posted.length], ['sent', 2])
eq('to /api/contribute as JSON without credentials', [posted[0].url, posted[0].init.method, posted[0].init.credentials], ['/api/contribute', 'POST', 'omit'])
let n = 0
const failing = { ...io, fetch: async () => (n++, { ok: false }) }
eq('a failed chunk stops the rest', [await AL.sendContribution(many, { source: 'csv-billing-250', engine: SHA }, failing), n], ['failed', 1])
eq('a thrown error is failed', await AL.sendContribution(many, { source: 'csv-billing-250', engine: SHA }, { ...io, fetch: async () => { throw new Error('offline') } }), 'failed')

section('route')
const fakeDb = (fail = false) => {
  const rows = []
  return { rows, prepare: (q) => ({ bind: (...v) => ({ run: async () => { if (fail) throw new Error('d1 down'); rows.push({ q, v }) } }) }) }
}
const GOOD = bodies[1]
const call = async (body, headers = {}) => {
  const res = await POST(
    new Request('https://analyticascent.com/api/contribute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 TestBrowser', 'CF-Connecting-IP': '203.0.113.7', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
  return res.status
}
let db = fakeDb()
globalThis.__AA_DB = db
eq('a good chunk is 204', await call(GOOD), 204)
eq('one insert into contributions', [db.rows.length, db.rows[0].q.startsWith('INSERT INTO contributions')], [1, true])
const [cid, at, chunk, source, consent, engine, lineCount, linesJson] = db.rows[0].v
eq('row values', [cid, chunk, source, consent, engine, lineCount], [ID, 1, 'csv-billing-250', AL.CONSENT_VERSION, SHA, 600])
ok('received_at is an ISO time', /^\d{4}-\d{2}-\d{2}T/.test(at))
ok('lines_json is the validated lines', linesJson === JSON.stringify(GOOD.lines))
ok('nothing about the request is stored', !db.rows[0].v.some((v) => /203\.0\.113\.7|TestBrowser/.test(String(v))))

const bad = async (name, body, want = 400) => {
  const dd = fakeDb()
  globalThis.__AA_DB = dd
  eq(name, [await call(body), dd.rows.length], [want, 0])
}
const line = GOOD.lines[0]
const withLine = (l) => ({ ...GOOD, lines: [l] })
await bad('an extra body key is 400', { ...GOOD, salt: 'x' })
await bad('a missing body key is 400', { id: ID, chunk: 0, source: 'csv-freeform', consent: AL.CONSENT_VERSION, lines: GOOD.lines })
await bad('a bad id is 400', { ...GOOD, id: 'not-a-uuid' })
await bad('a chunk index past the cap is 400', { ...GOOD, chunk: AL.CONTRIBUTE_MAX_CHUNKS })
await bad('a fractional chunk is 400', { ...GOOD, chunk: 1.5 })
await bad('an unknown source is 400', { ...GOOD, source: 'xlsx' })
await bad('another consent version is 400', { ...GOOD, consent: 'contribute-v0' })
await bad('an engine value that is not a commit is 400', { ...GOOD, engine: 'main' })
await bad('no lines is 400', { ...GOOD, lines: [] })
await bad('a line with raw is 400', withLine({ ...line, raw: {} }))
await bad('a line with a readable tracking number is 400', withLine({ ...line, trackingNo: '1Z999AA10123456784' }))
await bad('a ref that is not a code is 400', withLine({ ...line, refs: ['ORDER-1001'] }))
await bad('too many refs is 400', withLine({ ...line, refs: Array(9).fill('') }))
await bad('a recipient field is 400', withLine({ ...line, receiverName: 'Pat' }))
await bad('a description over 200 characters is 400', withLine({ ...line, description: 'x'.repeat(201) }))
await bad('a control character is 400', withLine({ ...line, zone: '2\n' }))
await bad('a text amount is 400', withLine({ ...line, net: '12.00' }))
await bad('an amount past the cap is 400', withLine({ ...line, net: 1e9 }))
await bad('another carrier is 400', withLine({ ...line, carrier: 'FedEx' }))
await bad('an unknown bucket is 400', withLine({ ...line, bucket: 'Other' }))
await bad('a missing field is 400', withLine(Object.fromEntries(Object.entries(line).filter(([k]) => k !== 'zone'))))
await bad('a non-boolean freight is 400', withLine({ ...line, freight: 'yes' }))
await bad('not JSON is 400', 'lines=1')
await bad('an array body is 400', [GOOD])
await bad('more than 5,000 lines is 400', { ...GOOD, lines: Array(5001).fill(line) })
db = fakeDb()
globalThis.__AA_DB = db
eq('another site is 403', await call(GOOD, { 'Sec-Fetch-Site': 'cross-site' }), 403)
eq('another origin is 403', await call(GOOD, { Origin: 'https://evil.test' }), 403)
eq('this origin is accepted', await call(GOOD, { Origin: 'https://analyticascent.com', 'Sec-Fetch-Site': 'same-origin' }), 204)
eq('over 2 MB is 413', await call(JSON.stringify({ ...GOOD, pad: 'x'.repeat(AL.CONTRIBUTE_MAX_BYTES) })), 413)
const big = { ...GOOD, lines: Array(5000).fill(line) }
ok('5,000 lines fit under 2 MB', JSON.stringify(big).length < AL.CONTRIBUTE_MAX_BYTES, String(JSON.stringify(big).length))
eq('5,000 lines is accepted', await call(big), 204)
delete globalThis.__AA_DB
eq('no database is 503', await call(GOOD), 503)
globalThis.__AA_DB = fakeDb(true)
eq('a failing insert is 502', await call(GOOD), 502)
delete globalThis.__AA_DB

report()
