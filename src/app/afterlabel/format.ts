// Formatting only. Every value passed in comes from the engine's Report.

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export { usd }
export const money = (v: number) => usd.format(v)
export const pct = (v: number) => (Number.isFinite(v) ? (v * 100).toFixed(1) : '0.0') + '%'
/** A result with its sign written out: U+2212 minus for a loss, plus for a gain. */
export const signed = (v: number) => (v < 0 ? '−' : '+') + money(Math.abs(v))

const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
/** Whole dollars, for the savings estimates the engine already rounds. */
export const dollars = (v: number) => usd0.format(v)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** An ISO date (2026-09-07) as "Sep 7". */
export const shortDay = (iso: string) => `${MONTHS[+iso.slice(5, 7) - 1] ?? ''} ${+iso.slice(8, 10)}`
