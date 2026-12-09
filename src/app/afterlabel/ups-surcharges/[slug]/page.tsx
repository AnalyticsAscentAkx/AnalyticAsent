import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ContactSection } from '@/components/ContactSection'
import { Container } from '@/components/Container'
import { FadeIn } from '@/components/FadeIn'
import { Breadcrumbs, Faq } from '@/components/Faq'
import { PageIntro } from '@/components/PageIntro'
import { RootLayout } from '@/components/RootLayout'
import {
  CHECKED,
  DISPUTE,
  GUARANTEE,
  SOURCES,
  SURCHARGES,
  SURCHARGE_INDEX_PATH,
  sourcesOf,
  surchargeBySlug,
  surchargePath,
  type Fact,
  type Surcharge,
} from '@/lib/afterlabel/surcharges'
import { pageMetadata } from '@/lib/site'

// One page per UPS invoice line item a merchant searches for. Every UPS statement is a Fact with its
// source and date, rendered with the citation beside it; the page adds no claim of its own beyond what
// the Afterlabel report shows.

export const dynamicParams = false

export function generateStaticParams() {
  return SURCHARGES.map((s) => ({ slug: s.slug }))
}

function load(slug: string): Surcharge {
  const s = surchargeBySlug(slug)
  if (!s) notFound()
  return s
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = load((await params).slug)
  return pageMetadata({
    title: s.title,
    ogTitle: s.h1,
    description: s.description,
    path: surchargePath(s.slug),
    image: '/afterlabel/opengraph-image',
    keywords: s.keywords,
  })
}

function Cite({ f }: { f: { src: Fact['src']; at?: string } }) {
  const src = SOURCES[f.src]
  return (
    <span className="text-sm text-[var(--text-faint)]">
      {' '}
      Source:{' '}
      <a href={src.href} target="_blank" rel="noopener noreferrer" className="text-[var(--blue-light)] hover:underline">
        {src.name}
        {f.at ? `, ${f.at}` : ''}
      </a>{' '}
      ({src.date}).
    </span>
  )
}

function Facts({ items }: { items: Fact[] }) {
  return (
    <ul role="list" className="mt-6 max-w-3xl space-y-4 leading-7 text-[var(--text-dim)]">
      {items.map((f) => (
        <li key={f.text} className="flex gap-3">
          <span aria-hidden="true" className="mt-3.5 h-px w-4 shrink-0 bg-[var(--blue)]" />
          <span>
            {f.text}
            <Cite f={f} />
          </span>
        </li>
      ))}
    </ul>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Container className="mt-16 sm:mt-20">
      <FadeIn>
        <div className="border-t border-[var(--line)] pt-8">
          <h2 className="font-display text-2xl font-medium text-white">{title}</h2>
          {children}
        </div>
      </FadeIn>
    </Container>
  )
}

export default async function SurchargePage({ params }: { params: Promise<{ slug: string }> }) {
  const s = load((await params).slug)
  const related = s.related.map((r) => surchargeBySlug(r)).filter((r): r is Surcharge => !!r)

  return (
    <RootLayout>
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Tools', path: '/tools' },
          { name: 'Afterlabel', path: '/afterlabel' },
          { name: 'UPS surcharges', path: SURCHARGE_INDEX_PATH },
          { name: s.name, path: surchargePath(s.slug) },
        ]}
      />
      <PageIntro eyebrow="UPS surcharges" title={s.h1}>
        <p>{s.definition.text}</p>
        <p className="mt-4">
          <Cite f={s.definition} />
        </p>
        {s.aka && <p className="mt-4 text-base">UPS also uses: {s.aka.join(', ')}.</p>}
      </PageIntro>

      <Container className="mt-12 sm:mt-16">
        <FadeIn>
          <p className="max-w-3xl text-sm text-[var(--text-faint)]">
            Every statement about UPS below is taken from UPS&apos;s own pages or the UPS Tariff, with the
            document&apos;s date. Checked against those sources on {CHECKED}. UPS changes its rates and surcharges;
            if a source has been updated since, it takes precedence. Nothing here is legal advice.
          </p>
          <div className="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--bg-card)] p-6">
            <p className="text-[var(--text-dim)]">
              See which of your orders carried this charge.{' '}
              <Link href="/afterlabel" className="font-semibold text-[var(--blue-light)] hover:underline">
                Run the free UPS invoice checker
              </Link>
              : drop in a UPS invoice CSV or PDF and a Shopify orders export, and it ties each charge line to the
              order it belongs to. It runs in your browser and the files are not uploaded.
            </p>
          </div>
        </FadeIn>
      </Container>

      <Section title="When UPS applies it">
        <Facts items={s.applies} />
        {s.figures?.map((t) => (
          <div key={t.caption} className="mt-10 max-w-3xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="mb-3 text-left font-display text-base font-semibold text-white">{t.caption}</caption>
              <thead>
                <tr className="border-b border-[var(--line-bright)] text-[var(--text-faint)]">
                  {t.head.map((h) => (
                    <th key={h} scope="col" className="py-2 pr-4 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.rows.map((r) => (
                  <tr key={r.join('|')} className="border-b border-[var(--line)] text-[var(--text)]">
                    {r.map((c, i) => (
                      <td key={i} className="py-2 pr-4 tabular-nums">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 leading-6">
              {t.note && <span className="text-sm text-[var(--text-dim)]">{t.note}</span>}
              <Cite f={t} />
            </p>
          </div>
        ))}
      </Section>

      <Section title="How to check it on your invoice">
        {s.checkUps.length > 0 && <Facts items={s.checkUps} />}
        <h3 className="mt-10 font-display text-lg font-semibold text-white">What the Afterlabel report shows</h3>
        <ul role="list" className="mt-4 max-w-3xl space-y-3 leading-7 text-[var(--text-dim)]">
          {s.checkReport.map((c) => (
            <li key={c} className="flex gap-3">
              <span aria-hidden="true" className="mt-3.5 h-px w-4 shrink-0 bg-[var(--blue)]" />
              {c}
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-3xl text-[var(--text-dim)]">
          <Link href="/afterlabel" className="font-semibold text-[var(--blue-light)] hover:underline">
            Open the checker
          </Link>{' '}
          to see which of your orders carried a {s.name.toLowerCase()} line.
        </p>
      </Section>

      <Section title="Disputing it">
        <Facts items={[...s.dispute, ...DISPUTE]} />
        <h3 className="mt-10 font-display text-lg font-semibold text-white">UPS Service Guarantee status</h3>
        <Facts items={[GUARANTEE]} />
      </Section>

      <Section title="Sources, with dates">
        <ul className="mt-8 space-y-6">
          {sourcesOf(s).map((id) => {
            const src = SOURCES[id]
            return (
              <li key={id} className="rule-fade pt-4">
                <a href={src.href} target="_blank" rel="noopener noreferrer" className="font-display font-semibold text-white hover:text-[var(--blue-light)]">
                  {src.name}
                </a>
                <p className="mt-1 text-xs text-[var(--text-faint)]">{src.date}</p>
                <p className="mt-1 text-sm leading-6 text-[var(--text-dim)]">{src.what}</p>
              </li>
            )
          })}
        </ul>
      </Section>

      <Container className="mt-20 sm:mt-28">
        <FadeIn>
          <div className="border-t border-[var(--line)] pt-10">
            <Faq items={s.faq} title={`${s.name}: questions people ask`} />
          </div>
        </FadeIn>
      </Container>

      <Container className="mt-16">
        <FadeIn>
          <div className="rule-fade pt-10">
            <h2 className="font-display text-xl font-medium text-white">Other UPS surcharges</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {related.map((o) => (
                <li key={o.slug}>
                  <Link
                    href={surchargePath(o.slug)}
                    className="inline-block rounded-full border border-[var(--line)] px-3 py-1 text-sm text-[var(--text-dim)] hover:text-white"
                  >
                    {o.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href={SURCHARGE_INDEX_PATH}
                  className="inline-block rounded-full border border-[var(--line)] px-3 py-1 text-sm text-[var(--text-dim)] hover:text-white"
                >
                  All UPS surcharges
                </Link>
              </li>
            </ul>
          </div>
        </FadeIn>
      </Container>

      <ContactSection />
    </RootLayout>
  )
}
