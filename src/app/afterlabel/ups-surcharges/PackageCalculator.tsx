'use client'

import { useState } from 'react'

import { DIVISOR, RULES, measure } from './package-rules'

// A package check against UPS's published domestic rules, as quoted with sources on these pages
// (src/lib/afterlabel/surcharges.ts, read 2026-12-09). It runs in the browser and stores nothing.
// Packaging rules (non-corrugated containers, soft packs, wrap and banding) cannot be checked from
// dimensions and are named below the result instead.

const field = 'w-full rounded-lg border border-[var(--line-bright)] bg-[var(--bg-raised)] px-3 py-2 text-base text-white tabular-nums'
const label = 'grid gap-1 text-sm text-[var(--text-dim)]'

export function PackageCalculator() {
  const [v, setV] = useState({ l: '', w: '', h: '', lb: '', rate: 'daily' as keyof typeof DIVISOR })
  const nums = [v.l, v.w, v.h, v.lb].map((x) => Number(x))
  const ready = nums.every((n) => Number.isFinite(n) && n > 0)
  const p = ready ? measure(nums.slice(0, 3), nums[3], DIVISOR[v.rate]) : null
  const hits = p ? { handling: RULES.handling.filter((r) => r.hit(p)), large: RULES.large.filter((r) => r.hit(p)), over: RULES.over.filter((r) => r.hit(p)) } : null
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }))

  return (
    <div className="mt-6 max-w-3xl rounded-2xl border border-[var(--line)] p-6">
      <h3 className="font-display text-lg font-semibold text-white">Check a box against UPS&apos;s rules</h3>
      <p className="mt-2 text-sm text-[var(--text-dim)]">
        Dimensional weight, billable weight and the size and weight rules for a US domestic package. Runs in your browser.
      </p>
      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
        <label className={label}>
          Length (in)
          <input inputMode="decimal" className={field} value={v.l} onChange={set('l')} />
        </label>
        <label className={label}>
          Width (in)
          <input inputMode="decimal" className={field} value={v.w} onChange={set('w')} />
        </label>
        <label className={label}>
          Height (in)
          <input inputMode="decimal" className={field} value={v.h} onChange={set('h')} />
        </label>
        <label className={label}>
          Weight (lb)
          <input inputMode="decimal" className={field} value={v.lb} onChange={set('lb')} />
        </label>
        <label className={label}>
          Rates
          <select className={field} value={v.rate} onChange={set('rate')}>
            <option value="daily">Daily (139)</option>
            <option value="retail">Retail (166)</option>
          </select>
        </label>
      </div>

      <div aria-live="polite" className="mt-6">
        {p && hits ? (
          <>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ['Dimensional weight', `${p.dim} lb`],
                ['Billable weight', `${p.billable} lb`],
                ['Length plus girth', `${p.girth} in`],
                ['Cubic size', `${p.cubic.toLocaleString('en-US')} cu in`],
              ].map(([k, val]) => (
                <div key={k} className="border-t border-[var(--line-bright)] pt-3">
                  <dd className="font-display text-xl text-white tabular-nums">{val}</dd>
                  <dt className="mt-1 text-xs text-[var(--text-faint)]">{k}</dt>
                </div>
              ))}
            </dl>
            <ul role="list" className="mt-6 space-y-2 text-[var(--text-dim)]">
              <li>
                <span className="text-white">Over maximum limits:</span>{' '}
                {hits.over.length ? `yes (${hits.over.map((r) => r.text).join('; ')}). UPS does not accept this package.` : 'no.'}
              </li>
              <li>
                <span className="text-white">Large Package Surcharge:</span>{' '}
                {hits.large.length ? `yes (${hits.large.map((r) => r.text).join('; ')}). Billed at a minimum of 90 lb.` : 'no.'}
              </li>
              <li>
                <span className="text-white">Additional Handling:</span>{' '}
                {hits.large.length
                  ? 'not charged when a Large Package Surcharge applies.'
                  : hits.handling.length
                    ? `yes (${hits.handling.map((r) => r.text).join('; ')}).`
                    : 'not by size or weight.'}
              </li>
            </ul>
          </>
        ) : (
          <p className="text-sm text-[var(--text-faint)]">Enter the box size and weight to see the result.</p>
        )}
      </div>
      <p className="mt-6 text-xs leading-5 text-[var(--text-faint)]">
        An estimate from UPS&apos;s published rules for domestic packages, quoted with sources on these pages (read
        December 9, 2026). Each dimension is rounded up to the next inch and the weight up to the next pound, as UPS
        describes. Additional Handling also applies to some packaging (containers not fully in corrugated cardboard,
        large soft packs, wrap, banding, wheels or straps), which dimensions cannot show. UPS measures the package and
        its invoice is final.
      </p>
    </div>
  )
}
