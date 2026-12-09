import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ContactSection } from '@/components/ContactSection'
import { Container } from '@/components/Container'
import { FadeIn } from '@/components/FadeIn'
import { Breadcrumbs, Faq } from '@/components/Faq'
import { PageIntro } from '@/components/PageIntro'
import { RootLayout } from '@/components/RootLayout'
import { ArticleStructuredData } from '@/components/StructuredData'
import { SURCHARGE_INDEX_PATH } from '@/lib/afterlabel/surcharges'
import { GUIDES_CHECKED, UPS_GUIDES, upsGuideBySlug, upsGuidePath, type GuideFact, type Source, type UpsGuide } from '@/lib/afterlabel/ups-guides'
import { pageMetadata } from '@/lib/site'

import { Section } from '../ups-surcharges/parts'

// One page per guide in src/lib/afterlabel/ups-guides.ts. Static siblings (ups-surcharges,
// dispute-ups-charges, opengraph-image) take precedence over this segment.

export const dynamicParams = false

export function generateStaticParams() {
  return UPS_GUIDES.map((g) => ({ guide: g.slug }))
}

function load(slug: string): UpsGuide {
  const g = upsGuideBySlug(slug)
  if (!g) notFound()
  return g
}

export async function generateMetadata({ params }: { params: Promise<{ guide: string }> }) {
  const g = load((await params).guide)
  return pageMetadata({
    title: g.title,
    ogTitle: g.h1,
    description: g.description,
    path: upsGuidePath(g.slug),
    image: '/afterlabel/opengraph-image',
    keywords: g.keywords,
  })
}

const link = 'text-[var(--blue-light)] hover:underline'

function SourceLink({ s }: { s: Source }) {
  return (
    <a href={s.href} target="_blank" rel="noopener noreferrer" className={link}>
      {s.name}
    </a>
  )
}

function Cite({ f }: { f: GuideFact }) {
  return (
    <span className="text-sm text-[var(--text-faint)]">
      {' '}
      {f.src ? (
        <>
          Source: <SourceLink s={f.src} />
          {f.at ? `, ${f.at}` : ''} (read {GUIDES_CHECKED}).
        </>
      ) : (
        <>
          From:{' '}
          {(f.from ?? []).map((s, i) => (
            <span key={s.href}>
              {i ? '; ' : ''}
              <SourceLink s={s} />
            </span>
          ))}
          .
        </>
      )}
    </span>
  )
}

export default async function GuidePage({ params }: { params: Promise<{ guide: string }> }) {
  const g = load((await params).guide)
  const sources = [...new Map(g.sections.flatMap((s) => s.facts.flatMap((f) => (f.src ? [f.src] : (f.from ?? [])))).map((s) => [s.href, s])).values()]
  const others = UPS_GUIDES.filter((o) => o.slug !== g.slug)

  return (
    <RootLayout>
      <ArticleStructuredData headline={g.h1} description={g.description} path={upsGuidePath(g.slug)} published="2026-12-09" about={['UPS', ...g.keywords.slice(0, 1)]} />
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Tools', path: '/tools' },
          { name: 'Afterlabel', path: '/afterlabel' },
          { name: g.h1, path: upsGuidePath(g.slug) },
        ]}
      />
      <PageIntro eyebrow="Afterlabel" title={g.h1}>
        <p>{g.intro}</p>
        <p className="mt-4 text-base text-[var(--text-faint)]">
          Every statement credited to UPS or Shopify is taken from their own pages, read on {GUIDES_CHECKED}. Where we draw a
          conclusion of our own, the text says so. Nothing here is legal advice.
        </p>
      </PageIntro>

      {g.sections.map((s) => (
        <Section key={s.title} title={s.title}>
          <ul role="list" className="mt-6 max-w-3xl space-y-4 leading-7 text-[var(--text-dim)]">
            {s.facts.map((f) => (
              <li key={f.text} className="flex gap-3">
                <span aria-hidden="true" className="mt-3.5 h-px w-4 shrink-0 bg-[var(--blue)]" />
                <span>
                  {f.text}
                  <Cite f={f} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ))}

      <Section title="What the free UPS invoice checker shows">
        {g.report.map((t) => (
          <p key={t} className="mt-4 max-w-3xl text-[var(--text-dim)]">
            {t}
          </p>
        ))}
        <p className="mt-6">
          <Link href="/afterlabel" className="font-semibold text-[var(--blue-light)] hover:underline">
            Open the UPS invoice checker
          </Link>
        </p>
      </Section>

      <Section title="Sources">
        <ul className="mt-6 space-y-3">
          {sources.map((s) => (
            <li key={s.href} className="text-sm">
              <SourceLink s={s} />
              <span className="text-[var(--text-faint)]"> (read {GUIDES_CHECKED})</span>
            </li>
          ))}
        </ul>
      </Section>

      <Container className="mt-20 sm:mt-28">
        <FadeIn>
          <div className="border-t border-[var(--line)] pt-10">
            <Faq items={g.faq} />
          </div>
        </FadeIn>
      </Container>

      <Container className="mt-16">
        <FadeIn>
          <div className="rule-fade pt-10">
            <h2 className="font-display text-xl font-medium text-white">More on UPS invoices</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {[...others.map((o) => ({ href: upsGuidePath(o.slug), label: o.h1 })), { href: '/afterlabel/dispute-ups-charges', label: 'How to dispute a UPS charge' }, { href: SURCHARGE_INDEX_PATH, label: 'All UPS surcharges' }].map((o) => (
                <li key={o.href}>
                  <Link href={o.href} className="inline-block rounded-full border border-[var(--line)] px-3 py-1 text-sm text-[var(--text-dim)] hover:text-white">
                    {o.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </FadeIn>
      </Container>

      <ContactSection />
    </RootLayout>
  )
}
