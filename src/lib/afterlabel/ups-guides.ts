// Three guides for questions merchants search around a UPS invoice that the surcharge pages do not answer:
// late delivery refunds, the Billing Center CSV, and the real shipping cost of a Shopify order. Every
// statement credited to UPS or Shopify carries its page, section and the date it was read (2026-12-09).
// Where no page says a thing outright, the text says it is our reading, never theirs. Facts that could not
// be read on the owner's page (Tariff exclusions, the Billing Center click path) are left out.

export const GUIDES_CHECKED = 'December 9, 2026'

export interface Source {
  name: string
  href: string
}

export interface GuideFact {
  text: string
  /** null when the sentence is our own reading of the cited pages rather than their statement. */
  src: Source | null
  at?: string
  /** For our own readings: the pages the reading is drawn from. */
  from?: Source[]
}

export interface GuideSection {
  title: string
  facts: GuideFact[]
}

export interface UpsGuide {
  slug: string
  /** SEO title, before " - Analytics Ascent". At most 55 characters. */
  title: string
  h1: string
  /** 120 to 155 characters. */
  description: string
  keywords: string[]
  intro: string
  sections: GuideSection[]
  /** What the free checker shows for this question. */
  report: string[]
  faq: { q: string; a: string }[]
}

const UPS_GUARANTEE: Source = {
  name: 'UPS Service Guarantee',
  href: 'https://www.ups.com/us/en/support/shipping-support/legal-terms-conditions/ups-service-guarantee',
}
const UPS_BILLING: Source = { name: 'UPS, Manage UPS Billing and Invoices', href: 'https://www.ups.com/us/en/business-solutions/ups-billing' }
const UPS_REFUND_HELP: Source = {
  name: 'UPS Help Center, Refund for Service Guarantee',
  href: 'https://www.ups.com/us/en/fragments/support-portal-fragments/refund-for-service-guarantee-ss',
}
const UPS_BILLING_SUPPORT: Source = { name: 'UPS Billing Center Help & Support', href: 'https://billing.ups.com/support' }
const UPS_DICTIONARY: Source = {
  name: 'UPS Billing Data Dictionary (zip)',
  href: 'https://assets.ups.com/adobe/assets/urn:aaid:aem:7694b0a6-9906-408a-b41d-09f6d1fc4ff9/original/as/userguide-us-en.zip',
}
const SHOPIFY_EXPORT: Source = { name: 'Shopify Help Center, Exporting orders', href: 'https://help.shopify.com/en/manual/orders/export-orders' }
const SHOPIFY_REPORTS: Source = {
  name: 'Shopify Help Center, Order reports',
  href: 'https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports/order-reports',
}
const SHOPIFY_LABEL_BILLING: Source = {
  name: 'Shopify Help Center, Shipping label billing and taxes',
  href: 'https://help.shopify.com/en/manual/fulfillment/fulfilling-orders/shipping-labels/billing-and-taxes',
}
const SHOPIFY_SHIPPING_BILLING: Source = {
  name: 'Shopify Help Center, Shopify Shipping billing',
  href: 'https://help.shopify.com/manual/shipping/shopify-shipping/billing-and-taxes',
}
const SHOPIFY_LABELS: Source = {
  name: 'Shopify Help Center, Understanding shipping labels',
  href: 'https://help.shopify.com/en/manual/shipping/understanding-shipping/understanding-shipping-labels',
}

export const UPS_GUIDES: UpsGuide[] = [
  {
    slug: 'ups-late-delivery-refund',
    title: 'UPS late delivery refund: which services qualify',
    h1: 'UPS late delivery refund: which services qualify and how to ask',
    description:
      'Which UPS services still carry the Service Guarantee, how to request a late delivery refund in Billing Center and the 15-day limit, with UPS sources.',
    keywords: [
      'UPS late delivery refund',
      'UPS guaranteed service refund',
      'UPS service guarantee',
      'UPS GSR',
      'does UPS refund late ground deliveries',
      'UPS money back guarantee',
    ],
    intro:
      'UPS refunds late deliveries only on the services it still guarantees, and only when the payer asks within 15 days of the scheduled delivery date. UPS Ground is not on the list.',
    sections: [
      {
        title: 'Which services the guarantee covers today',
        facts: [
          { text: 'The UPS Service Guarantee is active for these US domestic air services: UPS Next Day Air Early, Next Day Air, Next Day Air Saver and 2nd Day Air A.M.', src: UPS_GUARANTEE, at: 'domestic list' },
          { text: 'It is also active for these international services: Worldwide Express Plus, Worldwide Express, Worldwide Express NA1, Worldwide Express Saver, Worldwide Saver, Worldwide Express Freight Midday and Worldwide Express Freight.', src: UPS_GUARANTEE, at: 'international list' },
          { text: 'UPS says the guarantee remains suspended for all other UPS shipments and services, from any origin to any destination. UPS Ground is not on the active list.', src: UPS_GUARANTEE },
          { text: 'Until further notice, the guaranteed delivery time for UPS Next Day Air Saver is extended to end of day (11:59 p.m. on the guaranteed day).', src: UPS_GUARANTEE },
          { text: 'UPS states that the guarantee is subject to change and to the conditions, exclusions and limitations in the UPS Tariff/Terms and Conditions of Service.', src: UPS_GUARANTEE },
        ],
      },
      {
        title: 'Holiday 2026',
        facts: [
          { text: 'For Air packages scheduled for delivery from November 27 to January 2, UPS extends the scheduled delivery times: Next Day Air Early and Worldwide Express Plus by 90 minutes, other time-definite air services to 3:00 p.m. or end of day depending on service and location.', src: UPS_GUARANTEE, at: 'Holiday 2026 Service Modifications' },
          { text: 'UPS says Ground and Standard packages may need extra transit time from November 16, 2026 to January 8, 2027, and points to ups.com/ctc for current transit times.', src: UPS_GUARANTEE, at: 'Operational Adjustments' },
        ],
      },
      {
        title: 'How to request a refund',
        facts: [
          { text: 'Packages covered by the guarantee may be eligible for a Guaranteed Service Refund when delivered late. The payer requests it in UPS Billing Center, on the Dispute & Refund History page.', src: UPS_BILLING, at: 'FAQ: refund for a package delivered late' },
          { text: 'UPS says refund requests must be submitted within 15 days of the scheduled delivery date.', src: UPS_REFUND_HELP },
          { text: 'Without a UPS account, or without access to Billing Center, the refund can be requested by phone on 1-800-PICK-UPS (1-800-742-5877).', src: UPS_BILLING, at: 'FAQ: refund for a package delivered late' },
          { text: 'If you are unsure whether a shipment qualifies, UPS points to the service level and eligibility on its Service Guarantee page.', src: UPS_REFUND_HELP },
          { text: 'Our reading: UPS describes the refund only as a request made by the payer, in Billing Center or by phone, and nowhere as a credit it applies by itself. Plan on asking for it.', src: null, from: [UPS_BILLING, UPS_REFUND_HELP] },
        ],
      },
    ],
    report: [
      'The report adds up what this invoice spent on the services UPS still guarantees, so you know how much could qualify before you check tracking.',
      'Late deliveries are not on the invoice itself: check the tracking of those packages, then request the refund within the 15 days.',
    ],
    faq: [
      {
        q: 'Does UPS refund late UPS Ground deliveries?',
        a: 'Not today. UPS lists its Service Guarantee as active for Next Day Air Early, Next Day Air, Next Day Air Saver and 2nd Day Air A.M. in the US and for listed Worldwide Express services, and says it remains suspended for all other services. UPS Ground is not on the active list (UPS Service Guarantee page, read December 9, 2026).',
      },
      {
        q: 'How long do I have to request a UPS late delivery refund?',
        a: '15 days from the scheduled delivery date. The UPS Help Center page on refunds for the Service Guarantee says requests must be submitted within 15 days of the scheduled delivery date, through UPS Billing Center (read December 9, 2026).',
      },
      {
        q: 'Is the UPS late delivery refund automatic?',
        a: 'UPS describes it as a request made by the payer, on the Dispute & Refund History page of UPS Billing Center or by phone on 1-800-742-5877, and does not describe it as automatic. Plan on requesting it.',
      },
      {
        q: 'Can I request a UPS refund without a UPS account?',
        a: 'Yes. UPS says that without an account, or without access to Billing Center, a Guaranteed Service Refund can be requested by phone on 1-800-PICK-UPS (1-800-742-5877).',
      },
    ],
  },
  {
    slug: 'ups-billing-center-csv',
    title: 'UPS Billing Center CSV: 270 columns, no headers',
    h1: 'The UPS Billing Center invoice CSV: 270 columns and no headers',
    description:
      'Why the UPS Billing Center invoice CSV has no headers, the change from 250 to 270 columns in September 2026, and the simpler 32-column summary file.',
    keywords: [
      'UPS billing center csv',
      'UPS invoice csv no headers',
      'UPS 270 column csv',
      'UPS billing data file',
      'UPS invoice download',
      'UPS billing data dictionary',
    ],
    intro:
      'UPS Billing Center offers the invoice as a 270-column CSV with no header row, made for importing into accounting systems. Here is what that file is, what changed in September 2026, and the simpler file UPS suggests instead.',
    sections: [
      {
        title: 'The 270-column file',
        facts: [
          { text: 'UPS offers a 270-column CSV invoice in a standardized UPS Billing Data format, used mainly to import billing data into accounting systems and databases.', src: UPS_BILLING, at: 'FAQ: no column headers' },
          { text: 'The 270-column CSV has no column headers. To add them, UPS says to download the header row from the Billing Center Help & Support page.', src: UPS_BILLING, at: 'FAQ: no column headers' },
          { text: 'That Help & Support page sits behind the Billing Center sign-in.', src: UPS_BILLING_SUPPORT },
          { text: 'UPS publishes a Billing Data Dictionary describing the format as a download linked from its billing page.', src: UPS_DICTIONARY },
        ],
      },
      {
        title: 'From 250 to 270 columns',
        facts: [
          { text: 'UPS says that as of September 2026 the CSV header row file grows from 250 to 270 columns, and that anyone who imports, parses or validates the file automatically should review their integrations. Customers who do not rely on the file structure need no change.', src: UPS_BILLING, at: 'Updates to the CSV Header Row File' },
          { text: 'UPS says the updated header file is available in the Billing Center Help & Support Center.', src: UPS_BILLING, at: 'Updates to the CSV Header Row File' },
        ],
      },
      {
        title: 'The simpler file, and older invoices',
        facts: [
          { text: 'UPS says many customers find the 32-column summary CSV invoice a better alternative: a little less detailed, with all the same charges, and easier to use.', src: UPS_BILLING, at: 'FAQ: no column headers' },
          { text: 'Invoices stay available in Billing Center for 56 weeks after the issue date. Without a Billing Center account, copies come from billing support: 1-800-811-1648 for domestic and export, 1-866-493-7140 for import.', src: UPS_BILLING, at: 'FAQ: copy of my invoice' },
          { text: 'Billing Center is also where a bill is reviewed, paid or disputed.', src: UPS_BILLING },
        ],
      },
    ],
    report: [
      'The free checker reads the CSV with or without a header row, in the 250-column and the 270-column layout, and the invoice PDF. A column mapper covers anything unusual.',
      'Recipient name and address columns are dropped as the file is read, in your browser. The file is not uploaded.',
    ],
    faq: [
      {
        q: 'Why does my UPS invoice CSV have no column headers?',
        a: 'The 270-column UPS Billing Data CSV is made for importing into accounting systems and ships without a header row. UPS says to download the header row from the Billing Center Help & Support page, which needs a Billing Center sign-in.',
      },
      {
        q: 'When did the UPS CSV change from 250 to 270 columns?',
        a: 'UPS says the header row file grows from 250 to 270 columns as of September 2026. Its notice gives the month, not a day, and asks anyone who imports or parses the file automatically to review their integrations.',
      },
      {
        q: 'Is there an easier UPS invoice file than the 270-column CSV?',
        a: 'UPS points to the 32-column summary CSV invoice: a little less detailed, with all the same charges, and easier to use.',
      },
      {
        q: 'How far back can I download UPS invoices?',
        a: 'UPS says invoices stay available in Billing Center for 56 weeks after the issue date. For anything older, or without a Billing Center account, UPS billing support can send copies.',
      },
    ],
  },
  {
    slug: 'shopify-shipping-cost-per-order',
    title: 'True shipping cost per Shopify order, from UPS',
    h1: 'The true shipping cost of a Shopify order when you ship with UPS',
    description:
      'What a Shopify order shows for shipping, what Shopify label reports and adjustments cover, and why labels on your own UPS account need the UPS invoice.',
    keywords: [
      'shopify shipping cost per order',
      'shopify actual shipping cost',
      'shopify shipping label adjustment',
      'shopify ups shipping cost',
      'shopify shipping profit per order',
      'shopify order export shipping column',
    ],
    intro:
      'Shopify shows what each customer paid for shipping. What the label really cost, and what the carrier added afterwards, depends on where the label was bought.',
    sections: [
      {
        title: 'What the customer paid',
        facts: [
          { text: 'In a Shopify orders CSV export, the Shipping column is the total shipping cost charged on the order and Shipping Method is the method used.', src: SHOPIFY_EXPORT, at: 'order export columns' },
          { text: 'Exports of up to 50 orders, or the current page, download directly; larger exports or exports by date are emailed to you and the store owner.', src: SHOPIFY_EXPORT },
        ],
      },
      {
        title: 'Labels bought in Shopify',
        facts: [
          { text: "Shopify's Shipping labels by order report lists the shipping price the customer was charged next to the label cost the merchant paid, with carrier, service and weight.", src: SHOPIFY_REPORTS, at: 'Shipping labels by order' },
          { text: 'Shopify says those label reports exclude return labels, cancelled or voided labels, adjustments, and labels not purchased in Shopify.', src: SHOPIFY_REPORTS, at: 'Shipping labels reports' },
          { text: 'Label charges are on the Shopify bill: Settings, Billing, open the bill, then the number of shipping fees in the Shipping section gives a per-order breakdown.', src: SHOPIFY_SHIPPING_BILLING, at: 'Viewing label charges' },
        ],
      },
      {
        title: 'Adjustments after the label',
        facts: [
          { text: 'A label price adjustment happens when the carrier finds the label information (weight, dimensions, mail class) was inaccurate; the carrier debits or credits the difference to the Shopify account.', src: SHOPIFY_SHIPPING_BILLING, at: 'Price adjustments' },
          { text: 'Shopify lists adjustments in the order timeline and bills them on the next bill, sometimes well after the label was bought because of carrier processing time.', src: SHOPIFY_LABEL_BILLING, at: 'How price adjustments are billed' },
          { text: 'Label refunds come back as a shipping label credit for future labels, and a label can be voided only within 30 days of purchase.', src: SHOPIFY_SHIPPING_BILLING, at: 'Label refunds' },
        ],
      },
      {
        title: 'Labels bought on your own UPS account',
        facts: [
          { text: 'Shopify says you can buy a label outside Shopify, directly from a carrier, and add the tracking number to the order.', src: SHOPIFY_LABELS, at: 'Options for buying shipping labels' },
          { text: "Our reading: Shopify's label billing and label reports cover labels bought in the Shopify admin, and the reports name labels not purchased in Shopify as excluded. A label bought on your own UPS account, through ShipStation or by a 3PL is billed by UPS, so its cost and every later adjustment are on the UPS invoice and nowhere in Shopify.", src: null, from: [SHOPIFY_REPORTS, SHOPIFY_LABEL_BILLING] },
        ],
      },
    ],
    report: [
      'The free checker ties every line of the UPS invoice to the Shopify order it belongs to, then sets what the customer paid (the Shipping column of the orders export) against what UPS billed, corrections included.',
      'It runs in your browser with the UPS CSV or PDF and the Shopify orders export. Nothing is uploaded.',
    ],
    faq: [
      {
        q: 'Where do I see what a customer paid for shipping in Shopify?',
        a: 'In the orders CSV export, the Shipping column is the total shipping charged on the order and Shipping Method is the method. For labels bought in Shopify, the Shipping labels by order report also shows it next to the label cost.',
      },
      {
        q: 'Does Shopify show UPS adjustments?',
        a: 'For labels bought in Shopify, yes: Shopify lists price adjustments in the order timeline and bills them on the next bill. Its label reports exclude labels not purchased in Shopify, so a label bought on your own UPS account, through ShipStation or by a 3PL is adjusted on the UPS invoice instead.',
      },
      {
        q: 'How do I see the real UPS cost of each Shopify order?',
        a: 'When the labels are bought on your own UPS account, the cost and the later corrections are only on the UPS invoice. Tie the invoice lines to the orders by tracking number or reference, then compare them with the Shipping column of the Shopify orders export. The free checker on this site does that in your browser.',
      },
    ],
  },
]

export const upsGuideBySlug = (slug: string) => UPS_GUIDES.find((g) => g.slug === slug)
export const upsGuidePath = (slug: string) => `/afterlabel/${slug}`
