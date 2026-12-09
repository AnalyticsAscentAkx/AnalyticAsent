'use client'

import { useEffect, useRef, useState } from 'react'

import { HEAVY_RATIO, type ChartSeries, type GroupPoint, type WeekPoint, type WeightPoint } from '@/lib/afterlabel/engine'

import { money, shortDay } from './format'

// The report's charts: inline SVG drawn from the engine's chart series. Nothing here computes a figure; the
// only arithmetic is geometry (scales and positions). Rules: one accent blue for what the page is about,
// the report's inert grey for the rest, every text in a text token, recessive grid, no animation.
// Each chart is one tab stop: arrow keys move between marks, pointer hover does the same, and the
// tooltip text is read out through a polite live region. "Show as table" gives the same numbers.

const INERT = '#64748b'
const BLUE = 'var(--blue)'
const H = 240
const axisText = 'fill-[var(--text-faint)] text-[11px] tabular-nums'
const labelText = 'fill-[var(--text-dim)] text-[12px]'
const th = 'py-2 pr-4 text-left text-xs font-semibold text-[var(--text-faint)]'
const thNum = `${th} text-right`
const td = 'border-b border-[var(--line)] py-2 pr-4 text-[var(--text-dim)]'
const tdNum = `${td} text-right tabular-nums`
const lbs = (v: number) => `${v.toLocaleString('en-US')} lb`
const SHARE = `${Math.round(HEAVY_RATIO * 100)}%`

/** A rounded top step for a scale: 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(v: number) {
  if (!(v > 0)) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}
function scale(max: number, steps = 4) {
  const step = niceStep(max / steps)
  const top = Math.max(step, Math.ceil(max / step) * step)
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) }
}
const shortMoney = (v: number) => (v >= 1000 ? `$${(v / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}k` : `$${v.toLocaleString('en-US')}`)

/** A column with a 4px rounded top and a square foot on the baseline. */
function colPath(x: number, y: number, w: number, h: number, r = 4) {
  r = Math.max(0, Math.min(r, w / 2, h))
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}
/** A bar with a 4px rounded right end and a square start on the baseline. */
function barPath(x: number, y: number, w: number, h: number, r = 4) {
  r = Math.max(0, Math.min(r, h / 2, w))
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`
}

interface Tip {
  x: number
  y: number
  text: string
}

/** Width of the chart's box, so the viewBox is drawn at 1:1 and text keeps its size on a phone. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(640)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, w }
}

function Swatch({ kind, color }: { kind: 'bar' | 'dot' | 'line'; color: string }) {
  if (kind === 'line') return <span aria-hidden="true" className="inline-block h-px w-4 align-middle" style={{ background: color }} />
  return <span aria-hidden="true" className={`inline-block align-middle ${kind === 'dot' ? 'h-2 w-2 rounded-full' : 'h-2 w-3 rounded-sm'}`} style={{ background: color }} />
}

function Chart({
  title,
  note,
  summary,
  legend,
  count,
  tipOf,
  table,
  draw,
  height = H,
}: {
  title: string
  note?: string
  summary: string
  legend?: { kind: 'bar' | 'dot' | 'line'; color: string; label: string }[]
  count: number
  tipOf: (i: number, w: number) => Tip
  table: React.ReactNode
  draw: (w: number, active: number | null, set: (i: number | null) => void) => React.ReactNode
  height?: number
}) {
  const { ref, w } = useWidth()
  const [active, setActive] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const tip = active !== null && active < count ? tipOf(active, w) : null
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (e.key === 'Escape') {
      setActive(null)
    } else if (count && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault()
      setActive(e.key === 'Home' ? 0 : count - 1)
    } else if (step && count) {
      e.preventDefault()
      setActive((a) => (a === null ? 0 : (a + step + count) % count))
    }
  }
  return (
    <figure className="mt-12">
      <figcaption>
        <span className="font-display text-lg font-medium text-white">{title}</span>
        {note ? <span className="mt-1 block max-w-3xl text-sm text-[var(--text-dim)]">{note}</span> : null}
      </figcaption>
      {legend ? (
        <ul role="list" className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--text-dim)]">
          {legend.map((l) => (
            <li key={l.label} className="flex items-center gap-2">
              <Swatch kind={l.kind} color={l.color} />
              {l.label}
            </li>
          ))}
        </ul>
      ) : null}
      <div ref={ref} className="relative mt-4">
        <svg
          viewBox={`0 0 ${w} ${height}`}
          width="100%"
          role="img"
          aria-label={summary}
          tabIndex={0}
          onKeyDown={onKey}
          onFocus={() => setActive((a) => a ?? 0)}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
          className="block overflow-visible rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue-light)]"
        >
          {draw(w, active, setActive)}
        </svg>
        <div aria-live="polite" className="sr-only">{tip?.text ?? ''}</div>
        {tip ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded border border-[var(--line-bright)] bg-[var(--bg-raised)] px-3 py-2 text-xs whitespace-nowrap text-[var(--text)] tabular-nums"
            style={{ left: Math.min(Math.max(tip.x, 90), w - 90), top: tip.y - 8 }}
          >
            {tip.text}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="mt-3 text-sm font-semibold text-[var(--text-dim)] underline decoration-[var(--line-bright)] underline-offset-4 hover:text-[var(--blue-light)]"
      >
        {open ? 'Hide the table' : 'Show as table'}
      </button>
      {open ? <div className="mt-3 max-h-80 overflow-auto">{table}</div> : null}
    </figure>
  )
}

// ------------------------------------------------------------------------------------------- weekly spend

function WeeklyChart({ weeks, undated }: { weeks: WeekPoint[]; undated: number }) {
  const m = { l: 52, r: 92, t: 12, b: 28 }
  const val = (v: number) => Math.max(0, v)
  const { top, ticks } = scale(Math.max(...weeks.map((p) => val(p.base) + val(p.corrections)), 1))
  const geo = (w: number) => {
    const plotW = w - m.l - m.r
    const plotH = H - m.t - m.b
    const band = plotW / weeks.length
    const bw = Math.min(44, band * 0.6)
    const y = (v: number) => m.t + plotH - (v / top) * plotH
    return { plotW, plotH, band, bw, y, x: (i: number) => m.l + band * i + (band - bw) / 2 }
  }
  const tipText = (p: WeekPoint) => `Week of ${shortDay(p.start)}: ${money(p.base)} at the label, ${money(p.corrections)} in corrections after it`
  return (
    <Chart
      title="UPS spend by week"
      note={`Each week by invoice date, split into what was charged at the label and the corrections added after it.${undated ? ` ${money(undated)} of charges had no readable invoice date and are not shown.` : ''}`}
      summary={`Stacked columns of UPS spend for ${weeks.length} ${weeks.length === 1 ? 'week' : 'weeks'} from the week of ${shortDay(weeks[0].start)}, split into charges at the label and corrections after the label.`}
      legend={[
        { kind: 'bar', color: INERT, label: 'Charged at the label' },
        { kind: 'bar', color: BLUE, label: 'Corrections after the label' },
      ]}
      count={weeks.length}
      tipOf={(i, w) => {
        const g = geo(w)
        const p = weeks[i]
        return { x: g.x(i) + g.bw / 2, y: g.y(val(p.base) + val(p.corrections)), text: tipText(p) }
      }}
      table={
        <table className="w-full min-w-[28rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--line-bright)]">
              <th scope="col" className={th}>Week starting</th>
              <th scope="col" className={thNum}>At the label</th>
              <th scope="col" className={thNum}>Corrections after the label</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((p) => (
              <tr key={p.week}>
                <td className={td}>{p.start}</td>
                <td className={tdNum}>{money(p.base)}</td>
                <td className={tdNum}>{money(p.corrections)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      draw={(w, active, set) => {
        const g = geo(w)
        const last = weeks.length - 1
        const lp = weeks[last]
        const lb = val(lp.base)
        const lc = val(lp.corrections)
        // Direct labels beside the last column, kept at least 14px apart.
        const baseMid = (g.y(0) + g.y(lb)) / 2
        const corrMid = Math.min((g.y(lb) - 2 + g.y(lb + lc)) / 2, baseMid - 14)
        return (
          <>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.l} x2={m.l + g.plotW} y1={g.y(t)} y2={g.y(t)} stroke="var(--line)" strokeWidth={1} />
                <text x={m.l - 8} y={g.y(t) + 4} textAnchor="end" className={axisText}>
                  {shortMoney(t)}
                </text>
              </g>
            ))}
            {weeks.map((p, i) => {
              const x = g.x(i)
              const b = val(p.base)
              const c = val(p.corrections)
              const hb = g.y(0) - g.y(b)
              const hc = Math.max(0, g.y(b) - g.y(b + c) - 2)
              const dim = active !== null && active !== i
              return (
                <g key={p.week} onPointerEnter={() => set(i)} opacity={dim ? 0.55 : 1}>
                  <rect x={m.l + g.band * i} y={m.t} width={g.band} height={g.plotH} fill="transparent" />
                  {hb > 0 ? <path d={hc > 0 ? `M${x},${g.y(b)}H${x + g.bw}V${g.y(0)}H${x}Z` : colPath(x, g.y(b), g.bw, hb)} fill={INERT} /> : null}
                  {hc > 0 ? <path d={colPath(x, g.y(b + c), g.bw, hc)} fill={BLUE} /> : null}
                  <text x={x + g.bw / 2} y={H - 8} textAnchor="middle" className={axisText}>
                    {shortDay(p.start)}
                  </text>
                </g>
              )
            })}
            <text x={g.x(last) + g.bw + 8} y={baseMid + 4} className={labelText}>
              At the label
            </text>
            {lc > 0 ? (
              <text x={g.x(last) + g.bw + 8} y={corrMid + 4} className={labelText}>
                Corrections
              </text>
            ) : null}
          </>
        )
      }}
    />
  )
}

// ---------------------------------------------------------------------------------- bars by zone/service

function BarsChart({ title, note, head, rows, label }: { title: string; note: string; head: string; rows: GroupPoint[]; label: (r: GroupPoint) => string }) {
  const rowH = 28
  const height = rows.length * rowH + 4
  const labelW = Math.min(190, Math.max(...rows.map((r) => label(r).length * 7)) + 12)
  const valueW = 150
  const max = Math.max(...rows.map((r) => r.perPackage), 0.01)
  const geo = (w: number) => {
    const area = Math.max(40, w - labelW - valueW)
    return { area, wOf: (v: number) => Math.max(2, (Math.max(0, v) / max) * area) }
  }
  const tipText = (r: GroupPoint) => `${label(r)}: ${money(r.perPackage)} per package, ${r.packages.toLocaleString('en-US')} ${r.packages === 1 ? 'package' : 'packages'}, ${money(r.cost)} in total`
  return (
    <Chart
      title={title}
      note={note}
      height={height}
      summary={`Bar chart of cost per package for ${rows.length} ${rows.length === 1 ? 'group' : 'groups'}: ${rows.map((r) => `${label(r)} ${money(r.perPackage)}`).join(', ')}.`}
      count={rows.length}
      tipOf={(i, w) => ({ x: labelW + geo(w).wOf(rows[i].perPackage) / 2, y: i * rowH + 6, text: tipText(rows[i]) })}
      table={
        <table className="w-full min-w-[28rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--line-bright)]">
              <th scope="col" className={th}>{head}</th>
              <th scope="col" className={thNum}>Packages</th>
              <th scope="col" className={thNum}>UPS cost</th>
              <th scope="col" className={thNum}>Per package</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td className={td}>{label(r)}</td>
                <td className={tdNum}>{r.packages.toLocaleString('en-US')}</td>
                <td className={tdNum}>{money(r.cost)}</td>
                <td className={tdNum}>{money(r.perPackage)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      draw={(w, active, set) => {
        const g = geo(w)
        return (
          <>
            <line x1={labelW} x2={labelW} y1={0} y2={height} stroke="var(--line-bright)" strokeWidth={1} />
            {rows.map((r, i) => {
              const y = i * rowH
              const bw = g.wOf(r.perPackage)
              return (
                <g key={r.label} onPointerEnter={() => set(i)} opacity={active !== null && active !== i ? 0.55 : 1}>
                  <rect x={0} y={y} width={w} height={rowH} fill="transparent" />
                  <text x={labelW - 10} y={y + rowH / 2 + 4} textAnchor="end" className={labelText}>
                    {label(r)}
                  </text>
                  <path d={barPath(labelW, y + 8, bw, rowH - 16)} fill={INERT} />
                  <text x={labelW + bw + 8} y={y + rowH / 2 + 4} className="fill-[var(--text)] text-[12px] tabular-nums">
                    {money(r.perPackage)}
                    <tspan className="fill-[var(--text-faint)]"> ({r.packages.toLocaleString('en-US')})</tspan>
                  </text>
                </g>
              )
            })}
          </>
        )
      }}
    />
  )
}

// ------------------------------------------------------------------------------- entered against billed

function WeightChart({ weights }: { weights: ChartSeries['weights'] }) {
  const pts: WeightPoint[] = [...weights.points].sort((a, b) => a.entered - b.entered || a.billed - b.billed)
  const m = { l: 52, r: 16, t: 12, b: 40 }
  const height = 300
  const { top, ticks } = scale(Math.max(...pts.map((p) => Math.max(p.entered, p.billed)), 1), 5)
  const geo = (w: number) => {
    const plotW = w - m.l - m.r
    const plotH = height - m.t - m.b
    return { plotW, plotH, x: (v: number) => m.l + (v / top) * plotW, y: (v: number) => m.t + plotH - (v / top) * plotH }
  }
  const tipText = (p: WeightPoint) => `Entered ${lbs(p.entered)}, billed ${lbs(p.billed)}${p.heavy ? `, above ${SHARE} of entered` : ''}`
  const shown = pts.length < weights.total ? `${pts.length.toLocaleString('en-US')} of ${weights.total.toLocaleString('en-US')} packages, an even sample` : `${weights.total.toLocaleString('en-US')} packages`
  return (
    <Chart
      title="Entered against billed weight"
      note={`One dot per package (${shown}). Dots above the line were billed heavier than entered; blue ones by more than ${SHARE}, usually dimensional weight.`}
      summary={`Scatter plot of entered against billed weight for ${shown}; ${weights.heavy.toLocaleString('en-US')} of ${weights.total.toLocaleString('en-US')} packages were billed above ${SHARE} of entered weight.`}
      legend={[
        { kind: 'dot', color: BLUE, label: `Billed above ${SHARE} of entered` },
        { kind: 'dot', color: INERT, label: `Within ${SHARE}` },
        { kind: 'line', color: 'var(--text-faint)', label: 'Billed equals entered' },
      ]}
      height={height}
      count={pts.length}
      tipOf={(i, w) => {
        const g = geo(w)
        return { x: g.x(pts[i].entered), y: g.y(pts[i].billed) - 4, text: tipText(pts[i]) }
      }}
      table={
        <table className="w-full min-w-[24rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--line-bright)]">
              <th scope="col" className={thNum}>Entered (lb)</th>
              <th scope="col" className={thNum}>Billed (lb)</th>
              <th scope="col" className={th}>Above {SHARE}</th>
            </tr>
          </thead>
          <tbody>
            {pts.map((p, i) => (
              <tr key={i}>
                <td className={tdNum}>{p.entered.toLocaleString('en-US')}</td>
                <td className={tdNum}>{p.billed.toLocaleString('en-US')}</td>
                <td className={td}>{p.heavy ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      draw={(w, active, set) => {
        const g = geo(w)
        return (
          <>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.l} x2={m.l + g.plotW} y1={g.y(t)} y2={g.y(t)} stroke="var(--line)" strokeWidth={1} />
                <text x={m.l - 8} y={g.y(t) + 4} textAnchor="end" className={axisText}>
                  {t.toLocaleString('en-US')}
                </text>
                <text x={g.x(t)} y={height - m.b + 16} textAnchor="middle" className={axisText}>
                  {t.toLocaleString('en-US')}
                </text>
              </g>
            ))}
            <text x={m.l + g.plotW / 2} y={height - 4} textAnchor="middle" className={axisText}>
              Entered weight (lb)
            </text>
            <text x={m.l} y={m.t - 2} className={axisText}>
              Billed (lb)
            </text>
            <line x1={g.x(0)} y1={g.y(0)} x2={g.x(top)} y2={g.y(top)} stroke="var(--text-faint)" strokeWidth={1} strokeDasharray="4 4" />
            {pts.map((p, i) => (
              <g key={i} onPointerEnter={() => set(i)}>
                <circle cx={g.x(p.entered)} cy={g.y(p.billed)} r={3.5} fill={p.heavy ? BLUE : INERT} fillOpacity={0.85} />
                <circle cx={g.x(p.entered)} cy={g.y(p.billed)} r={6} fill="transparent" />
              </g>
            ))}
            {active !== null && pts[active] ? (
              <circle cx={g.x(pts[active].entered)} cy={g.y(pts[active].billed)} r={6} fill="none" stroke="var(--text)" strokeWidth={1.5} />
            ) : null}
          </>
        )
      }}
    />
  )
}

/** The four charts, each only when its series has data. Freight reports get the weekly chart only. */
export function ReportCharts({ series }: { series: ChartSeries }) {
  const any = series.weekly.length || series.byZone.length || series.byService.length || series.weights.points.length
  if (!any) return null
  return (
    <div className="mt-16">
      <h2 className="font-display text-2xl font-medium text-white">Charts</h2>
      {series.weekly.length ? <WeeklyChart weeks={series.weekly} undated={series.undated} /> : null}
      {series.byZone.length ? (
        <BarsChart
          title="Cost per package by zone"
          head="Zone"
          note="Everything UPS billed on each package, averaged by the zone on the invoice. The number in brackets is the package count."
          rows={series.byZone}
          label={(r) => `Zone ${r.label}`}
        />
      ) : null}
      {series.weights.points.length ? <WeightChart weights={series.weights} /> : null}
      {series.byService.length ? (
        <BarsChart
          title="Cost per package by service"
          head="Service"
          note="The service mix: everything UPS billed on each package, averaged by service. The number in brackets is the package count."
          rows={series.byService}
          label={(r) => r.label}
        />
      ) : null}
    </div>
  )
}
