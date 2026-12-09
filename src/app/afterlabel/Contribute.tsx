'use client'

import Link from 'next/link'
import { useState } from 'react'

import type { ChargeLine } from '@/lib/afterlabel/engine'
import { CONTRIBUTE_CHUNK_LINES, CONTRIBUTE_FIELDS, sendContribution, type ContributeSource } from '@/lib/afterlabel/contribute'

import { pill } from './Waitlist'

// The opt-in under a real report. The box starts unticked and nothing is sent until the visitor ticks it and
// presses Send; what is sent is built in src/lib/afterlabel/contribute.ts.

const ENGINE = process.env.AFTERLABEL_ENGINE_SHA ?? ''

const FIELD_LABELS: Record<(typeof CONTRIBUTE_FIELDS)[number], string> = {
  carrier: 'carrier',
  invoiceDate: 'invoice date',
  chargeCategory: 'charge category',
  chargeCode: 'charge code',
  chargeClassification: 'charge classification',
  description: 'charge description',
  net: 'net amount',
  enteredWeight: 'entered weight',
  billedWeight: 'billed weight',
  zone: 'zone',
  serviceLevel: 'service',
  freight: 'air freight flag',
  bucket: 'the group Afterlabel put the charge in',
  invoiceId: 'invoice number (as a one-way code)',
  trackingNo: 'tracking number (as a one-way code)',
  leadTrackingNo: 'lead shipment number (as a one-way code)',
  refs: 'order references (as one-way codes)',
}

type Sending = 'idle' | 'sending' | 'sent' | 'failed'

export function Contribute({ lines, source }: { lines: ChargeLine[]; source: ContributeSource }) {
  const [agreed, setAgreed] = useState(false)
  const [state, setState] = useState<Sending>('idle')
  const requests = Math.ceil(lines.length / CONTRIBUTE_CHUNK_LINES)

  const send = async () => {
    if (!agreed || state === 'sending' || state === 'sent') return
    setState('sending')
    setState(await sendContribution(lines, { source, engine: ENGINE }, { crypto: window.crypto, fetch: window.fetch.bind(window) }))
  }

  return (
    <div className="rule-fade mt-16 pt-8">
      <label className="flex max-w-3xl items-start gap-3 text-[var(--text-dim)]">
        <input
          type="checkbox"
          checked={agreed}
          disabled={state === 'sending' || state === 'sent'}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-1.5 h-4 w-4 shrink-0 accent-[var(--blue)]"
        />
        <span>
          Help improve Afterlabel: send the charge lines from this report, with names and addresses left out and
          tracking numbers and order references replaced by one-way codes.
        </span>
      </label>
      <details className="mt-4 max-w-3xl pl-7 text-sm leading-6 text-[var(--text-dim)]">
        <summary className="cursor-pointer text-white">What is sent</summary>
        <p className="mt-3">
          {lines.length.toLocaleString('en-US')} charge lines, in {requests} {requests === 1 ? 'request' : 'requests'}, each line with these
          fields only: {CONTRIBUTE_FIELDS.map((k) => FIELD_LABELS[k]).join(', ')}.
        </p>
        <p className="mt-3">
          Also sent: the kind of file (CSV layout or PDF layout), the version of the reader that read it and the version
          of this wording. Never sent: the file itself, names, addresses, account numbers, tracking numbers or order
          references in readable form, or anything from the Shopify and ShipStation exports.
        </p>
        <p className="mt-3">
          The one-way codes are made in this tab with a random key that is thrown away after sending, so the same
          tracking number gets the same code within this report and a different one in any other. The lines are kept in
          our database at Cloudflare in Western Europe and used to improve the readers and the savings estimates.{' '}
          <Link href="/privacy" className="text-[var(--blue-light)] hover:underline">
            Privacy notice
          </Link>
          .
        </p>
      </details>
      <div className="mt-4 flex flex-wrap items-center gap-4 pl-7">
        <button type="button" className={`${pill} disabled:cursor-not-allowed disabled:opacity-50`} disabled={!agreed || state === 'sending' || state === 'sent'} onClick={send}>
          {state === 'sending' ? 'Sending…' : 'Send'}
        </button>
        <p aria-live="polite" className="text-sm text-[var(--text-dim)]">
          {state === 'sent'
            ? 'Sent. Thank you.'
            : state === 'failed'
              ? 'That did not go through. You can try again.'
              : ''}
        </p>
      </div>
    </div>
  )
}
