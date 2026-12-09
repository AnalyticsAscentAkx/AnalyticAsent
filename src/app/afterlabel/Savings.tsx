import type { LeverId, Savings as EngineSavings, SavingsLever } from '@/lib/afterlabel/engine'
import { surchargePath } from '@/lib/afterlabel/surcharges'

import { dollars } from './format'

// The savings estimate and the insights, rendered from the engine's estimateSavings(). Every figure, basis
// and assumption comes from the engine; this file only lays them out. Bar widths are the only arithmetic.

/** The surcharge page that explains each lever, where one exists. */
const PAGE: Partial<Record<LeverId, { slug: string; label: string }>> = {
  'address-corrections': { slug: 'address-correction', label: 'About UPS address corrections' },
  'dimensional-weight': { slug: 'dimensional-weight', label: 'About UPS dimensional weight' },
  'disputable-corrections': { slug: 'shipping-charge-correction', label: 'About shipping charge corrections and the 180-day limit' },
}

const note = 'mt-3 max-w-3xl text-[var(--text-dim)]'
const h2 = 'font-display text-2xl font-medium text-white'

/** Levers worth a row: something to estimate or an amount to check. Parcel levers are hidden on freight-only files. */
export function shownLevers(s: EngineSavings): SavingsLever[] {
  return s.levers.filter((l) => !(s.freightOnly && l.parcelOnly) && (l.high > 0 || l.eligibleAmount > 0))
}

function amountText(l: SavingsLever) {
  if (l.high === 0) return `${dollars(l.eligibleAmount)} to check`
  return l.low === l.high ? dollars(l.high) : `${dollars(l.low)} to ${dollars(l.high)}`
}

export function SavingsSection({ savings }: { savings: EngineSavings }) {
  const levers = shownLevers(savings)
  if (!levers.length) return null
  const max = Math.max(...levers.map((l) => l.high), 1)
  return (
    <section aria-labelledby="savings-h" className="mt-16">
      <h2 id="savings-h" className={h2}>
        What you could save (estimate)
      </h2>
      <p className="stat mt-4 font-display text-4xl font-medium sm:text-5xl">
        {dollars(savings.total.low)} to {dollars(savings.total.high)}{' '}
        <span className="font-sans text-lg font-normal text-[var(--text-dim)]">a period like this one</span>
      </p>
      <p className={note}>Estimates from your own invoice, not a quote from UPS. Each one shows how it was worked out.</p>
      <ul role="list" className="mt-8 space-y-6">
        {levers.map((l) => {
          const page = PAGE[l.id]
          const ranged = l.high > 0
          return (
            <li key={l.id} className="text-sm">
              <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[minmax(170px,260px)_1fr_170px]">
                <span className="text-white">
                  {l.title}
                  {l.id === 'disputable-corrections' ? <span className="ml-2 text-xs text-[var(--text-faint)]">uncertain</span> : null}
                </span>
                <span aria-hidden="true" className="relative order-3 col-span-2 h-2 rounded-full bg-[var(--line)] sm:order-none sm:col-span-1">
                  {ranged ? (
                    <span
                      className="absolute inset-y-0 rounded-full"
                      style={{
                        left: `${(l.low / max) * 100}%`,
                        width: `max(4px, ${((l.high - l.low) / max) * 100}%)`,
                        background: 'var(--blue)',
                      }}
                    />
                  ) : null}
                </span>
                <span className="text-right text-[var(--text-dim)] tabular-nums">{amountText(l)}</span>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-semibold text-[var(--text-faint)] hover:text-[var(--blue-light)]">
                  How this was worked out
                </summary>
                <div className="mt-2 max-w-3xl space-y-2 text-[var(--text-dim)]">
                  <p>{l.basis}</p>
                  <p>{l.assumption}</p>
                  {page ? (
                    <p>
                      <a href={surchargePath(page.slug)} className="text-[var(--blue-light)] underline underline-offset-4">
                        {page.label}
                      </a>
                    </p>
                  ) : null}
                </div>
              </details>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function Insights({ insights }: { insights: string[] }) {
  if (!insights.length) return null
  return (
    <section aria-labelledby="insights-h" className="mt-16">
      <h2 id="insights-h" className={h2}>
        Insights
      </h2>
      <ul role="list" className="mt-6 max-w-3xl space-y-3 text-[var(--text-dim)]">
        {insights.map((t) => (
          <li key={t} className="border-l border-[var(--line-bright)] pl-4">
            {t}
          </li>
        ))}
      </ul>
    </section>
  )
}
