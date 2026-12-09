import { SITE_URL } from '@/lib/site'

// Structured data, for the crawlers that will not read prose.
//
// The Dataset block is the interesting one. Google runs a separate index for
// datasets — Dataset Search — fed almost entirely by schema.org/Dataset markup,
// and competition in it is a fraction of ordinary web search because most sites
// publishing data never declare it. A downloadable CSV with a licence and a
// described method is exactly what that index wants, so it is close to free
// distribution for the one page built to be downloaded.

const ORG = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'Analytics Ascent',
  url: SITE_URL,
  description:
    'Analytics and optimisation for operations: part matching and should-cost benchmarking, route and collection optimisation, inventory planning, pricing and bidding models.',
  sameAs: ['https://craakash.substack.com/'],
  owns: {
    '@type': 'WebSite',
    name: 'parkingnetherlands.com',
    url: 'https://parkingnetherlands.com/',
    description:
      'Public charge points and register-listed parking in the Netherlands, priced for a specific stop.',
  },
}

export function SiteStructuredData() {
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG,
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Analytics Ascent',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
    ],
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}

export interface DatasetMeta {
  name: string
  description: string
  path: string
  files: { name: string; description: string; /** Site path; defaults to <path>/downloads/<name>. */ url?: string; format?: string }[]
  /** Licence URL; defaults to CC BY 4.0. */
  license?: string
  /** Who to credit; defaults to the organisation. */
  creatorName?: string
  keywords: string[]
  /** ISO date the data was last rebuilt. */
  modified: string
  measurementTechnique?: string
}

export function DatasetStructuredData({ dataset }: { dataset: DatasetMeta }) {
  const url = `${SITE_URL}${dataset.path}`
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: dataset.name,
    description: dataset.description,
    url,
    keywords: dataset.keywords,
    dateModified: dataset.modified,
    isAccessibleForFree: true,
    license: dataset.license ?? 'https://creativecommons.org/licenses/by/4.0/',
    creator: dataset.creatorName
      ? { '@type': 'Organization', name: dataset.creatorName, parentOrganization: { '@id': `${SITE_URL}/#organization` } }
      : ORG,
    publisher: { '@id': `${SITE_URL}/#organization` },
    measurementTechnique: dataset.measurementTechnique,
    distribution: dataset.files.map((f) => ({
      '@type': 'DataDownload',
      name: f.name,
      description: f.description,
      encodingFormat: f.format ?? 'text/csv',
      contentUrl: f.url ? `${SITE_URL}${f.url}` : `${url}/downloads/${f.name}`,
    })),
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}

export function SoftwareStructuredData({
  name,
  description,
  path,
}: {
  name: string
  description: string
  path: string
}) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    description,
    url: `${SITE_URL}${path}`,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any modern browser',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    creator: ORG,
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}

/**
 * A sourced explainer page. The dates are the ones printed on the page (when the sources were read), so
 * the markup never claims a freshness the content does not have.
 */
export function ArticleStructuredData({
  headline,
  description,
  path,
  published,
  modified = published,
  about,
}: {
  headline: string
  description: string
  path: string
  /** ISO date the page first went live. */
  published: string
  /** ISO date the sources were last checked. */
  modified?: string
  about?: string[]
}) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description,
    url: `${SITE_URL}${path}`,
    mainEntityOfPage: `${SITE_URL}${path}`,
    datePublished: published,
    dateModified: modified,
    author: { '@id': `${SITE_URL}/#organization` },
    publisher: ORG,
    ...(about?.length ? { about: about.map((name) => ({ '@type': 'Thing', name })) } : {}),
    inLanguage: 'en-US',
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}
