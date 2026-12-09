import Link from 'next/link'

import { ContactSection } from '@/components/ContactSection'
import { Container } from '@/components/Container'
import { FadeIn } from '@/components/FadeIn'
import { Breadcrumbs, Faq } from '@/components/Faq'
import { PageIntro } from '@/components/PageIntro'
import { RootLayout } from '@/components/RootLayout'
import { ArticleStructuredData } from '@/components/StructuredData'
import { CHECKED, DISPUTE, GUARANTEE, SOURCES, SURCHARGES, SURCHARGE_INDEX_PATH, surchargePath } from '@/lib/afterlabel/surcharges'
import { pageMetadata } from '@/lib/site'

import { Cite, Facts, Section } from '../ups-surcharges/parts'

// The question merchants ask most after "why was I charged this": how to get it reversed, and by when.
// Third-party pages quote 30, 90 and 180 days; this page gives the Tariff's own rule, section and date.
// Every UPS statement is one of the sourced facts the surcharge pages use; nothing is added from memory.

const PATH = '/afterlabel/dispute-ups-charges'

export const metadata = pageMetadata({
  title: 'How to dispute UPS charges: steps and 180-day limit',
  ogTitle: 'How to dispute a UPS charge or adjustment, from the UPS Tariff',
  description:
    'How to dispute a UPS charge or adjustment: the Billing Center steps, what the request must include and the 180-day limit in the UPS Tariff, with sources.',
  path: PATH,
  image: '/afterlabel/opengraph-image',
  keywords: [
    'dispute UPS charges',
    'how to dispute UPS shipping charge correction',
    'dispute UPS adjustment',
    'UPS billing dispute',
    'UPS dispute time limit',
    'UPS refund adjustment',
    'UPS late delivery refund',
  ],
})

const [ROUTE, DEADLINE, CONTENTS, PAYMENT] = DISPUTE

const FAQ = [
  {
    q: 'How long do I have to dispute a UPS charge?',
    a: '180 days from receiving the invoice. Section 53.1(a) of the UPS Tariff (effective April 17, 2026) says a request for an invoice adjustment must be received by UPS within 180 days of receiving the contested invoice, or any billing dispute is waived.',
  },
  {
    q: 'How do I dispute a UPS adjustment or shipping charge correction?',
    a: 'In the UPS Billing Center: locate the charge, select Dispute in the Actions menu and follow the prompts. The UPS Tariff lists shipping charge correction, billable weight, incorrect rate and type of service among the adjustments the 180-day rule covers, and the request must give the date of shipment, the tracking number for each disputed charge and the reason.',
  },
  {
    q: 'Can I dispute a UPS charge by email or by mail?',
    a: 'Yes. Section 53.1(c) of the UPS Tariff allows the request through the Billing Center at ups.com/billing, by email through the ups.com billing support category, or by mail to United Parcel Service, P.O. Box 7247-0244, Philadelphia, PA 19170-0001.',
  },
  {
    q: 'Does UPS refund late UPS Ground deliveries?',
    a: 'UPS lists its Service Guarantee as active for domestic Next Day Air Early, Next Day Air, Next Day Air Saver and 2nd Day Air A.M., and for listed Worldwide Express services, and states it remains suspended for all other UPS shipments and services. UPS Ground is not on the active list (UPS Service Guarantee page, checked December 9, 2026).',
  },
]

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="rule-fade grid gap-2 pt-6 sm:grid-cols-[3rem_1fr]">
      <span className="font-display text-2xl text-[var(--blue-light)]">{n}</span>
      <div>
        <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
        <div className="mt-2 max-w-3xl leading-7 text-[var(--text-dim)]">{children}</div>
      </div>
    </li>
  )
}

export default function DisputeUpsCharges() {
  return (
    <RootLayout>
      <ArticleStructuredData
        headline="How to dispute a UPS charge"
        description="How to dispute a UPS charge or adjustment: the Billing Center steps, what the request must include and the 180-day limit in the UPS Tariff."
        path={PATH}
        published="2026-12-09"
        about={['UPS', 'UPS billing dispute']}
      />
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Tools', path: '/tools' },
          { name: 'Afterlabel', path: '/afterlabel' },
          { name: 'Dispute UPS charges', path: PATH },
        ]}
      />
      <PageIntro eyebrow="Afterlabel" title="How to dispute a UPS charge">
        <p>
          If a UPS invoice carries a charge or an adjustment you think is wrong, the UPS Tariff sets the
          route and the deadline: 180 days from receiving the invoice, through the Billing Center, by
          email or by mail.
          <Cite f={DEADLINE} />
        </p>
        <p className="mt-4 text-base text-[var(--text-faint)]">
          Every statement about UPS here is taken from UPS&apos;s own pages or the UPS Tariff, with its
          date, checked on {CHECKED}. Nothing here is legal advice.
        </p>
      </PageIntro>

      <Section title="Step by step">
        <ol role="list" className="mt-6 space-y-6">
          <Step n={1} title="Find the charges and their invoice dates">
            The 180 days run from when you received the invoice, so start with the oldest. The free{' '}
            <Link href="/afterlabel" className="text-[var(--blue-light)] hover:underline">
              UPS invoice checker
            </Link>{' '}
            lists every correction added after the label, tied to the order it belongs to, from the CSV or
            PDF you download from UPS Billing Center. It runs in your browser; the files are not uploaded.
          </Step>
          <Step n={2} title="Open the dispute in UPS Billing Center">
            {ROUTE.text}
            <Cite f={ROUTE} />
          </Step>
          <Step n={3} title="Include what UPS asks for">
            {CONTENTS.text}
            <Cite f={CONTENTS} />
          </Step>
          <Step n={4} title="Keep paying the rest of the invoice">
            {PAYMENT.text}
            <Cite f={PAYMENT} />
          </Step>
        </ol>
      </Section>

      <Section title="What the 180-day rule covers">
        <Facts items={[DEADLINE]} />
      </Section>

      <Section title="Late deliveries">
        <Facts items={[GUARANTEE]} />
      </Section>

      <Section title="The charge you are disputing">
        <p className="mt-4 max-w-3xl text-[var(--text-dim)]">
          What each charge is and when UPS applies it, from UPS&apos;s own pages:
        </p>
        <ul role="list" className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {SURCHARGES.map((s) => (
            <li key={s.slug}>
              <Link href={surchargePath(s.slug)} className="font-semibold text-white hover:text-[var(--blue-light)]">
                {s.name}
              </Link>
              <p className="mt-1 text-sm text-[var(--text-dim)]">{s.line}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6">
          <Link href={SURCHARGE_INDEX_PATH} className="text-[var(--blue-light)] hover:underline">
            All UPS surcharges
          </Link>
        </p>
      </Section>

      <Section title="Sources, with dates">
        <ul className="mt-8 space-y-6">
          {(['tariff', 'billing', 'guarantee'] as const).map((id) => {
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
            <Faq items={FAQ} title="Disputing UPS charges: questions people ask" />
          </div>
        </FadeIn>
      </Container>

      <ContactSection />
    </RootLayout>
  )
}
