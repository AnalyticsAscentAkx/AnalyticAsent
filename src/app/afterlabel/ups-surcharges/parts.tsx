import { Container } from '@/components/Container'
import { FadeIn } from '@/components/FadeIn'
import { SOURCES, type Fact } from '@/lib/afterlabel/surcharges'

// The pieces every sourced UPS page renders with: a fact with its citation beside it, and a section.

export function Cite({ f }: { f: { src: Fact['src']; at?: string } }) {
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

export function Facts({ items }: { items: Fact[] }) {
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

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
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
