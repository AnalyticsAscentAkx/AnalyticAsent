import Link from 'next/link'

import { ContactSection } from '@/components/ContactSection'
import { Container } from '@/components/Container'
import { FadeIn } from '@/components/FadeIn'
import { Breadcrumbs } from '@/components/Faq'
import { PageIntro } from '@/components/PageIntro'
import { RootLayout } from '@/components/RootLayout'
import { CHECKED, DISPUTE, GUARANTEE, SOURCES, SURCHARGES, SURCHARGE_INDEX_PATH, surchargePath, type Fact } from '@/lib/afterlabel/surcharges'
import { SITE_URL, pageMetadata } from '@/lib/site'

export const metadata = pageMetadata({
  title: 'UPS surcharges list: every charge on your invoice',
  ogTitle: 'What each UPS surcharge on your invoice means',
  description:
    'What each UPS surcharge and correction on your invoice means, when UPS applies it and how to dispute it, from UPS pages and the UPS Tariff, with dates.',
  path: SURCHARGE_INDEX_PATH,
  image: '/afterlabel/opengraph-image',
  keywords: ['UPS surcharges', 'UPS invoice charges explained', 'UPS accessorial charges', 'UPS surcharge list', 'UPS invoice dispute'],
})

function Cite({ f }: { f: Fact }) {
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

export default function UpsSurcharges() {
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'UPS surcharges explained',
    itemListElement: SURCHARGES.map((s, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${SITE_URL}${surchargePath(s.slug)}`,
      name: s.name,
      description: s.line,
    })),
  }
  return (
    <RootLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Tools', path: '/tools' },
          { name: 'Afterlabel', path: '/afterlabel' },
          { name: 'UPS surcharges', path: SURCHARGE_INDEX_PATH },
        ]}
      />
      <PageIntro eyebrow="Afterlabel" title="UPS surcharges on your invoice, explained">
        <p>
          What each surcharge and correction on a UPS invoice is, when UPS applies it, how to check it and how to
          dispute it. Every statement is taken from UPS&apos;s own pages or the UPS Tariff, with the date. Checked on{' '}
          {CHECKED}.
        </p>
        <p className="mt-4">
          <Link href="/afterlabel/dispute-ups-charges" className="text-[var(--blue-light)] hover:underline">
            How to dispute a UPS charge
          </Link>
          : the Billing Center steps and the 180-day limit.
        </p>
      </PageIntro>

      <Container className="mt-12 sm:mt-16">
        <FadeIn>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-card)] p-6">
            <p className="text-[var(--text-dim)]">
              See which of your orders carried each charge.{' '}
              <Link href="/afterlabel" className="font-semibold text-[var(--blue-light)] hover:underline">
                Run the free UPS invoice checker
              </Link>
              : it ties every line of a UPS invoice CSV or PDF to the Shopify order it belongs to, in your browser,
              with nothing uploaded.
            </p>
          </div>
        </FadeIn>
      </Container>

      <Container className="mt-16 sm:mt-20">
        <FadeIn>
          <ul role="list" className="space-y-6">
            {SURCHARGES.map((s) => (
              <li key={s.slug} className="rule-fade pt-5">
                <Link href={surchargePath(s.slug)} className="font-display text-xl font-semibold text-white hover:text-[var(--blue-light)]">
                  {s.name}
                </Link>
                <p className="mt-1 max-w-3xl leading-7 text-[var(--text-dim)]">{s.line}</p>
              </li>
            ))}
          </ul>
        </FadeIn>
      </Container>

      <Container className="mt-20 sm:mt-28">
        <FadeIn>
          <div className="border-t border-[var(--line)] pt-8">
            <h2 className="font-display text-2xl font-medium text-white">Disputing a UPS charge</h2>
            <ul role="list" className="mt-6 max-w-3xl space-y-4 leading-7 text-[var(--text-dim)]">
              {[...DISPUTE, GUARANTEE].map((f) => (
                <li key={f.text} className="flex gap-3">
                  <span aria-hidden="true" className="mt-3.5 h-px w-4 shrink-0 bg-[var(--blue)]" />
                  <span>
                    {f.text}
                    <Cite f={f} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-6 max-w-3xl text-sm text-[var(--text-faint)]">Nothing here is legal advice.</p>
          </div>
        </FadeIn>
      </Container>

      <ContactSection />
    </RootLayout>
  )
}
