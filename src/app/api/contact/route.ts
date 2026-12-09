import { db } from '@/lib/db'
import { CONTACT_EMAIL } from '@/lib/site'
import { WAITLIST_KIND, validateWaitlist, waitlistText } from '@/lib/waitlist'

// Where a contact form submission actually goes.
//
// Runs at the edge on Cloudflare Pages, so the delivery credential stays on
// the server and the Google endpoint is never exposed to a page that anyone
// can read. It also means the browser posts same-origin and there is no CORS
// negotiation to go wrong.
//
// Every submission is first written to the D1 database bound as DB (src/lib/db.ts).
// Then, if configured, one notification route runs:
//   CONTACT_WEBHOOK_URL - a Google Apps Script web app that mails the enquiry
//                         and appends a row to a Sheet. No key, no spend.
//   RESEND_API_KEY      - a transactional email provider, as a second option.
// Once the row is stored, a failed notification does not fail the submission.
//
// With no database and no route the route says so with a 503 and a machine-readable
// code, and the form tells the visitor it was not saved. A form that silently
// accepts a message it cannot deliver is worse than no form.

export const runtime = 'edge'

const MAX = { name: 120, email: 200, company: 160, message: 5000 }

interface Payload {
  name?: string
  email?: string
  company?: string
  message?: string
  subject?: string
  /** Honeypot. Real people cannot fill a field they cannot see. */
  website?: string
  /** "afterlabel_waitlist" routes to the waitlist branch; anything else is a normal enquiry. */
  kind?: string
}

// Same delivery routes as an enquiry. The Apps Script reads `kind` and files this in its own sheet.
async function waitlist(body: Record<string, unknown>) {
  const v = validateWaitlist(body)
  if (!v.ok) return bad(v.message)
  const e = v.entry
  const env = process.env
  const subject = `Afterlabel waitlist: ${e.plan}`
  const text = waitlistText(e)
  const receivedAt = new Date().toISOString()

  const d = db()
  let stored = false
  if (d) {
    try {
      await d
        .prepare('INSERT INTO waitlist (received_at, email, store, parcels, carrier, plan, offer, stats, page) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(receivedAt, e.email, e.store, e.parcels, e.carrier, e.plan, e.offer, e.stats ? JSON.stringify(e.stats) : null, e.page)
        .run()
      stored = true
    } catch (err) {
      console.error('waitlist store failed:', err)
    }
  }

  try {
    if (env.CONTACT_WEBHOOK_URL) {
      const r = await fetch(env.CONTACT_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: env.CONTACT_WEBHOOK_TOKEN ?? '',
          kind: WAITLIST_KIND,
          to: CONTACT_EMAIL,
          subject,
          ...e,
          text,
          receivedAt: new Date().toISOString(),
        }),
      })
      if (!r.ok) throw new Error(`webhook responded ${r.status}`)
      return Response.json({ ok: true })
    }
    if (env.RESEND_API_KEY) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.RESEND_FROM ?? `Analytics Ascent <onboarding@resend.dev>`,
          to: [CONTACT_EMAIL],
          reply_to: e.email,
          subject,
          text,
        }),
      })
      if (!r.ok) throw new Error(`resend responded ${r.status}`)
      return Response.json({ ok: true })
    }
  } catch (err) {
    console.error('waitlist delivery failed:', err)
    if (stored) return Response.json({ ok: true })
    return bad('The signup could not be delivered just now.', 502, 'delivery-failed')
  }
  if (stored) return Response.json({ ok: true })
  if (d) return bad('The signup could not be delivered just now.', 502, 'delivery-failed')
  return bad('No delivery route is configured.', 503, 'not-configured')
}

const bad = (message: string, status = 400, code = 'invalid') =>
  Response.json({ ok: false, code, message }, { status })

export async function POST(request: Request) {
  let body: Payload
  try {
    body = (await request.json()) as Payload
  } catch {
    return bad('Could not read that submission.')
  }

  // Bots fill every field they find, including the one hidden from people.
  // Answer 200 so the sender learns nothing from the difference.
  if (body.website) return Response.json({ ok: true })

  if (body.kind === WAITLIST_KIND) return waitlist(body as Record<string, unknown>)

  const name = (body.name ?? '').trim().slice(0, MAX.name)
  const email = (body.email ?? '').trim().slice(0, MAX.email)
  const company = (body.company ?? '').trim().slice(0, MAX.company)
  const message = (body.message ?? '').trim().slice(0, MAX.message)
  const subject = (body.subject ?? '').trim().slice(0, 120)

  if (!name) return bad('A name is needed so we know who is writing.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
    return bad('That email address does not look right.')
  if (message.length < 10)
    return bad('Tell us a little more — a sentence about the problem is enough.')

  const heading = subject
    ? `Enquiry from analyticascent.com — ${subject}`
    : 'Enquiry from analyticascent.com'
  const text = [
    `Name:    ${name}`,
    `Email:   ${email}`,
    company ? `Company: ${company}` : null,
    subject ? `Topic:   ${subject}` : null,
    `Page:    ${request.headers.get('referer') ?? '(unknown)'}`,
    '',
    message,
  ]
    .filter((l) => l !== null)
    .join('\n')

  const env = process.env
  const webhook = env.CONTACT_WEBHOOK_URL
  const resendKey = env.RESEND_API_KEY

  const d = db()
  let stored = false
  if (d) {
    try {
      await d
        .prepare('INSERT INTO enquiries (received_at, name, email, company, topic, message) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(new Date().toISOString(), name, email, company, subject, message)
        .run()
      stored = true
    } catch (err) {
      console.error('enquiry store failed:', err)
    }
  }

  try {
    if (webhook) {
      const r = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: env.CONTACT_WEBHOOK_TOKEN ?? '',
          to: CONTACT_EMAIL,
          subject: heading,
          name,
          email,
          company,
          topic: subject,
          message,
          text,
          receivedAt: new Date().toISOString(),
        }),
      })
      // Apps Script answers 302 to its own usercontent host on success, which
      // fetch follows; anything that is not a 2xx by the end is a real failure.
      if (!r.ok) throw new Error(`webhook responded ${r.status}`)
      return Response.json({ ok: true })
    }

    if (resendKey) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.RESEND_FROM ?? `Analytics Ascent <onboarding@resend.dev>`,
          to: [CONTACT_EMAIL],
          reply_to: email,
          subject: heading,
          text,
        }),
      })
      if (!r.ok) throw new Error(`resend responded ${r.status}`)
      return Response.json({ ok: true })
    }
  } catch (e) {
    console.error('contact delivery failed:', e)
    if (stored) return Response.json({ ok: true })
    return bad(
      'The message could not be delivered just now.',
      502,
      'delivery-failed',
    )
  }

  if (stored) return Response.json({ ok: true })
  if (d) return bad('The message could not be delivered just now.', 502, 'delivery-failed')
  return bad('No delivery route is configured.', 503, 'not-configured')
}
