// The UPS surcharge explainer pages at /afterlabel/ups-surcharges. One entry per line item a US merchant
// finds on a UPS invoice and searches for. Every UPS statement here is taken from a UPS page or the UPS
// Tariff and carries its source and date; where UPS's wording was not read (invoice line text, most dollar
// amounts, the ZIP lists) the point is left out rather than filled in. Lines about what the Afterlabel
// report shows describe the site's own engine (src/lib/afterlabel/engine/classify.ts) and need no source.
//
// No React here: the tests bundle this file into node.

/** The date every UPS page below was last checked. Printed, not computed. */
export const CHECKED = 'December 9, 2026'

export type SourceId = 'tariff' | 'fuel' | 'avoid' | 'dims' | 'demand' | 'billing' | 'guarantee'

export type Source = { name: string; href: string; date: string; what: string }

export const SOURCES: Record<SourceId, Source> = {
  tariff: {
    name: 'UPS Tariff/Terms and Conditions of Service (United States)',
    href: 'https://assets.ups.com/adobe/assets/urn:aaid:aem:c6bf8a2f-018f-4aa0-838b-ffc1a75eb1d9/original/as/terms-carriage-us-en.pdf',
    date: `effective April 17, 2026; checked ${CHECKED}`,
    what: 'Definitions; section 3.1 (maximum limits); 24 (Residential Surcharge); 25 (Delivery Area Surcharge); 32 (correction of addresses); 40.7 to 40.9 (Large Package, Over Maximum Limits, Additional Handling); 41 (Demand Surcharges); 46 (charges billed to the shipper); 52 (shipping charge corrections); 53.1 (invoice adjustments).',
  },
  fuel: {
    name: 'UPS, Fuel Surcharges',
    href: 'https://www.ups.com/us/en/support/shipping-support/shipping-costs-rates/fuel-surcharges',
    date: `checked ${CHECKED}; latest row effective December 7, 2026`,
    what: 'The fuel indexes, the weekly Monday change, the 90-Day Fuel Surcharge History table and the November 16, 2026 change notice.',
  },
  avoid: {
    name: 'UPS, How To Avoid Shipping Charge Corrections',
    href: 'https://www.ups.com/us/en/support/shipping-support/shipping-dimensions-weight/avoid-additional-shipping-fees',
    date: `checked ${CHECKED}`,
    what: 'The common correction types, the Additional Handling and Large Package criteria, the 90 lb minimum billable weight and the maximum package limits.',
  },
  dims: {
    name: 'UPS, Shipping dimensions and weight',
    href: 'https://www.ups.com/us/en/support/shipping-support/shipping-dimensions-weight',
    date: `checked ${CHECKED}`,
    what: 'The dimensional weight formula, the divisors for Daily and Retail Rates, and how to round measurements.',
  },
  demand: {
    name: 'UPS, Demand Surcharges (November 17, 2026 update)',
    href: 'https://assets.ups.com/adobe/assets/urn:aaid:aem:2c542692-de10-4fa3-b507-3b4f181e0953/original/as/demand-surcharges-us-en.pdf',
    date: `dated November 17, 2026; checked ${CHECKED}`,
    what: 'Sections A and B: per-package Demand Surcharges by period through January 16, 2027, and the Higher Volume Shipper rule.',
  },
  billing: {
    name: 'UPS Billing Center',
    href: 'https://www.ups.com/us/en/business-solutions/ups-billing',
    date: `checked ${CHECKED}`,
    what: 'How to dispute a charge in the Billing Center, and what to do if the invoice is not there.',
  },
  guarantee: {
    name: 'UPS Service Guarantee',
    href: 'https://www.ups.com/us/en/support/shipping-support/legal-terms-conditions/ups-service-guarantee',
    date: `checked ${CHECKED}`,
    what: 'Which services the guarantee is active for, and the statement that it remains suspended for all others.',
  },
}

/** One statement and where it comes from. `at` names the section or part of the source. */
export type Fact = { text: string; src: SourceId; at?: string }

/** A table of figures; every figure in it comes from `src` and carries its dates in the header or rows. */
export type FigureTable = { caption: string; head: string[]; rows: string[][]; src: SourceId; at?: string; note?: string }

export type QA = { q: string; a: string }

export type Surcharge = {
  slug: string
  /** The charge as UPS names it. */
  name: string
  /** Other names UPS uses for the same charge or its variants. */
  aka?: string[]
  /** SEO title, before the site's " - Analytics Ascent" suffix. At most 55 characters. */
  title: string
  h1: string
  /** Meta description, 120 to 155 characters. */
  description: string
  keywords: string[]
  /** One line for the index page. */
  line: string
  definition: Fact
  applies: Fact[]
  figures?: FigureTable[]
  /** UPS statements that help check the line. */
  checkUps: Fact[]
  /** What the Afterlabel report shows for this charge (the site's own tool, no UPS source). */
  checkReport: string[]
  /** Dispute points specific to this charge, shown before the general route. */
  dispute: Fact[]
  faq: QA[]
  /** Sibling pages to link, by slug. */
  related: string[]
}

// The general dispute route, the same for every charge.
export const DISPUTE: Fact[] = [
  {
    text: 'UPS says an incorrect charge can be disputed in the UPS Billing Center: locate the charge, select Dispute in the Actions menu and follow the prompts. If the invoice is not available in the Billing Center, UPS says to call the billing support number printed on the invoice.',
    src: 'billing',
  },
  {
    text: 'A request for an invoice adjustment must be received by UPS within 180 days of receiving the contested invoice, or any billing dispute is waived. The Tariff lists incorrect rate, billable weight, type of service and shipping charge correction among the adjustments this covers.',
    src: 'tariff',
    at: 'section 53.1(a)',
  },
  {
    text: 'The request can be made through the Billing Center at ups.com/billing, by email through the ups.com billing support category, or by mail to United Parcel Service, P.O. Box 7247-0244, Philadelphia, PA 19170-0001. It must include the date of shipment, the tracking number for each disputed charge and the reason.',
    src: 'tariff',
    at: 'section 53.1(c)',
  },
  {
    text: 'A partial payment is not a request for adjustment, and UPS may refuse to issue an adjustment until all outstanding charges are paid in full.',
    src: 'tariff',
    at: 'section 53.1(c)',
  },
]

// The service guarantee, shown on every page beside the dispute route because it is the other thing a
// merchant asks UPS to credit.
export const GUARANTEE: Fact = {
  text: 'UPS lists its Service Guarantee as active for domestic UPS Next Day Air Early, Next Day Air, Next Day Air Saver and 2nd Day Air A.M., and for international UPS Worldwide Express Plus, Worldwide Express, Worldwide Express NA1, Worldwide Express Saver, Worldwide Saver, Worldwide Express Freight Midday and Worldwide Express Freight. UPS states the guarantee remains suspended for all other UPS shipments and services, from any origin to any destination. UPS Ground is not on the active list. Until further notice, the guaranteed delivery time for Next Day Air Saver is extended to end of day (11:59 p.m.).',
  src: 'guarantee',
}

const DISPUTE_FAQ = (name: string): QA => ({
  q: `How do I dispute a UPS ${name.toLowerCase()}?`,
  a: `UPS says an incorrect charge can be disputed in the UPS Billing Center: locate the charge, select Dispute in the Actions menu and follow the prompts. Under section 53.1 of the UPS Tariff (effective April 17, 2026), the request must be received by UPS within 180 days of receiving the contested invoice, or any billing dispute is waived, and it must give the date of shipment, the tracking number for each disputed charge and the reason.`,
})

export const SURCHARGES: Surcharge[] = [
  {
    slug: 'fuel-surcharge',
    name: 'Fuel Surcharge',
    title: 'UPS fuel surcharge: what it is and how it is set',
    h1: 'UPS fuel surcharge: what it is and how it is set',
    description:
      'How the UPS fuel surcharge is set: the EIA diesel and jet fuel indexes, the weekly Monday change, and the Ground and Air percentages as of December 2026.',
    keywords: ['UPS fuel surcharge', 'UPS fuel surcharge this week', 'UPS ground fuel surcharge', 'UPS fuel surcharge percentage', 'UPS fuel surcharge history'],
    line: 'A weekly percentage on top of transportation charges, tied to EIA diesel and jet fuel prices.',
    definition: {
      text: 'UPS adds a fuel surcharge as a percentage on top of transportation charges. The percentage is tied to a fuel price index and changes weekly, effective each Monday. UPS states the fuel surcharge is included on the weekly bill.',
      src: 'fuel',
    },
    applies: [
      { text: 'UPS Ground and UPS Ground Saver are indexed to the National U.S. Average On-Highway Diesel Fuel Price, as most recently released by the U.S. Energy Information Administration (EIA).', src: 'fuel' },
      { text: 'Domestic air services are indexed to the EIA U.S. Gulf Coast kerosene-type jet fuel price.', src: 'fuel' },
      { text: 'Changes take effect on Monday of each week.', src: 'fuel' },
      { text: 'The percentage that applies is the one in UPS’s 90-Day Fuel Surcharge History table in effect on the date of shipment, regardless of EIA released prices or the index tables.', src: 'fuel' },
      { text: 'UPS states that percentages and thresholds are subject to change without prior notice. Its page carries a notice that the U.S. Ground Domestic, Ground Saver, Domestic Air, International Air-Export and International Ground Export Import fuel surcharges change effective November 16, 2026.', src: 'fuel' },
    ],
    figures: [
      {
        caption: `Domestic fuel surcharge percentages, as of ${CHECKED}`,
        head: ['Effective', 'Domestic Ground', 'Domestic Air'],
        rows: [
          ['December 7, 2026', '28.75%', '29.25%'],
          ['November 30, 2026', '29.00%', '30.25%'],
        ],
        src: 'fuel',
        at: '90-Day Fuel Surcharge History',
        note: 'These figures change every week. Check the current row on the UPS fuel surcharge page.',
      },
    ],
    checkUps: [
      { text: 'Find the ship date of the package, then the row of the 90-Day Fuel Surcharge History table in effect on that date. UPS says that row’s Ground or Air percentage is the one that applies.', src: 'fuel' },
    ],
    checkReport: [
      'Fuel lines are grouped in the report’s Fuel surcharge bucket, with their total and share of your UPS spend.',
      'Each fuel line is added to the shipping cost of the order its package belongs to, so the per-order cost includes it.',
    ],
    dispute: [],
    faq: [
      {
        q: 'How often does the UPS fuel surcharge change?',
        a: 'Every week. UPS states the changes are effective on Monday of each week, and that the percentage in its 90-Day Fuel Surcharge History table in effect on the date of shipment is the one that applies (UPS fuel surcharge page, checked December 9, 2026).',
      },
      {
        q: 'What is the UPS fuel surcharge right now?',
        a: 'As of December 9, 2026, the row effective December 7, 2026 shows 28.75% for Domestic Ground and 29.25% for Domestic Air. The week before, effective November 30, 2026, was 29.00% and 30.25%. The figure changes weekly, so check the current row on the UPS fuel surcharge page.',
      },
      {
        q: 'What is the UPS Ground fuel surcharge based on?',
        a: 'UPS Ground and UPS Ground Saver are indexed to the National U.S. Average On-Highway Diesel Fuel Price as most recently released by the EIA. Domestic air is indexed to the EIA U.S. Gulf Coast kerosene-type jet fuel price (UPS fuel surcharge page, checked December 9, 2026).',
      },
    ],
    related: ['residential-surcharge', 'delivery-area-surcharge', 'demand-surcharge', 'shipping-charge-correction'],
  },
  {
    slug: 'residential-surcharge',
    name: 'Residential Surcharge',
    title: 'UPS residential surcharge: what it is, when it applies',
    h1: 'UPS residential surcharge: what it is and when it applies',
    description:
      'When UPS adds a Residential Surcharge, why a business address can still get one, and how it shows up as a shipping charge correction, from the UPS Tariff.',
    keywords: ['UPS residential surcharge', 'UPS residential delivery charge', 'UPS residential surcharge business address', 'UPS residential correction', 'residential surcharge UPS invoice'],
    line: 'Applies when the entered or the actual delivery address is a home, including a business run from a home.',
    definition: {
      text: 'UPS applies a Residential Surcharge when a package is delivered to an address it considers residential: a home, including a business operating out of a home. It applies if either the address entered in the UPS shipping system or the actual delivery address is residential, even when the shipper marked the address as commercial.',
      src: 'tariff',
      at: 'section 24 and definitions',
    },
    applies: [
      { text: 'A Residential Surcharge applies if either the delivery address entered in the UPS Shipping System or the actual delivery address is considered residential, regardless of the shipper’s designation of the address as commercial.', src: 'tariff', at: 'section 24' },
      { text: 'The Tariff defines Residential as an address that is a home, including, but not limited to, a business operating out of a home. If an address can be construed as either residential or commercial, it is considered residential.', src: 'tariff', at: 'definitions' },
      { text: 'UPS’s support page describes a residential delivery as delivery to a location that is a home or a home-based business in a residential area, such as a neighborhood.', src: 'avoid' },
      { text: 'UPS lists the Residential Surcharge among the common types of shipping charge correction. It can be added after the label when the address was classified incorrectly at shipping.', src: 'avoid' },
      { text: 'Where a Delivery Area Surcharge applies, it is charged in addition to the Residential Surcharge.', src: 'tariff', at: 'section 25' },
    ],
    checkUps: [
      { text: 'UPS says shippers can avoid residential delivery shipping charge corrections by selecting Residential Address in the shipping system address book.', src: 'avoid' },
    ],
    checkReport: [
      'Residential lines are grouped in the report’s Residential surcharge bucket and added to the shipping cost of each order, so you can see which orders carried one.',
      'If UPS marks the line as an adjustment, the report also counts it in the Charged after the label total.',
    ],
    dispute: [],
    faq: [
      {
        q: 'Why did UPS charge a residential surcharge on a business address?',
        a: 'Section 24 of the UPS Tariff (effective April 17, 2026) says the surcharge applies if either the address entered in the UPS Shipping System or the actual delivery address is considered residential, regardless of the shipper’s designation of the address as commercial. The Tariff counts a business operating out of a home as residential, and an address that can be construed as either is treated as residential.',
      },
      {
        q: 'Can a residential surcharge be added after the label is printed?',
        a: 'Yes. UPS lists the Residential Surcharge among the common types of shipping charge correction. UPS says selecting Residential Address in the shipping system address book avoids these corrections (UPS, How To Avoid Shipping Charge Corrections, checked December 9, 2026).',
      },
      {
        q: 'Can a package carry both a residential and a delivery area surcharge?',
        a: 'Yes. Section 25 of the UPS Tariff says the Delivery Area, Extended Delivery Area and Remote Area surcharges apply in addition to all other applicable charges, including the Residential Surcharge.',
      },
      DISPUTE_FAQ('Residential Surcharge'),
    ],
    related: ['delivery-area-surcharge', 'address-correction', 'shipping-charge-correction', 'fuel-surcharge'],
  },
  {
    slug: 'delivery-area-surcharge',
    name: 'Delivery Area Surcharge',
    aka: ['Extended Delivery Area Surcharge', 'Remote Area Surcharge'],
    title: 'UPS delivery area surcharge: DAS, extended and remote',
    h1: 'UPS Delivery Area Surcharge, Extended and Remote Area Surcharges',
    description:
      'When UPS charges a Delivery Area, Extended Delivery Area or Remote Area Surcharge, which ZIP codes it covers, and how it adds to the residential charge.',
    keywords: ['UPS delivery area surcharge', 'UPS extended delivery area surcharge', 'UPS remote area surcharge', 'UPS DAS charge', 'UPS delivery area surcharge zip codes'],
    line: 'A per-package charge for certain ZIP codes: Delivery Area or Extended in the 48 states, Remote Area in Alaska and Hawaii.',
    definition: {
      text: 'UPS applies a Delivery Area Surcharge, or the Extended Delivery Area Surcharge, to each package delivered to certain ZIP codes in the 48 contiguous states. A Remote Area Surcharge applies to packages delivered to, and On-Call Pickups from, certain ZIP codes in Alaska and Hawaii.',
      src: 'tariff',
      at: 'section 25',
    },
    applies: [
      { text: 'A Delivery Area Surcharge or an Extended Delivery Area Surcharge applies to each package delivered to certain ZIP codes within the 48 contiguous states.', src: 'tariff', at: 'section 25' },
      { text: 'A Remote Area Surcharge applies to each package delivered to, and any UPS On-Call Pickup service from, certain ZIP codes within Alaska and Hawaii.', src: 'tariff', at: 'section 25' },
      { text: 'The charge applies if either the address entered in the UPS Shipping System or the actual address falls within ZIP codes designated by UPS.', src: 'tariff', at: 'section 25' },
      { text: 'These charges apply in addition to all other applicable charges, including the Residential Surcharge.', src: 'tariff', at: 'section 25' },
    ],
    checkUps: [
      { text: 'The Tariff says the ZIP code listings are published at ups.com/rates. Compare the delivery ZIP code of the package with that listing.', src: 'tariff', at: 'section 25' },
    ],
    checkReport: [
      'These lines are grouped in the report’s Delivery area surcharge bucket, which covers the delivery area, extended area and remote area charges together.',
      'Each line is added to the shipping cost of the order it belongs to.',
    ],
    dispute: [],
    faq: [
      {
        q: 'What is the UPS remote area surcharge?',
        a: 'A charge on each package delivered to, and any UPS On-Call Pickup from, certain ZIP codes within Alaska and Hawaii (UPS Tariff section 25, effective April 17, 2026). The Delivery Area and Extended Delivery Area surcharges cover certain ZIP codes in the 48 contiguous states.',
      },
      {
        q: 'Which ZIP codes get a UPS delivery area surcharge?',
        a: 'The ZIP codes UPS designates. Section 25 of the UPS Tariff says the listings are at ups.com/rates, and that the charge applies if either the address entered in the UPS Shipping System or the actual address falls within those ZIP codes.',
      },
      {
        q: 'Is the delivery area surcharge charged on top of the residential surcharge?',
        a: 'Yes. Section 25 of the UPS Tariff says these charges apply in addition to all other applicable charges, including the Residential Surcharge.',
      },
      DISPUTE_FAQ('Delivery Area Surcharge'),
    ],
    related: ['residential-surcharge', 'address-correction', 'fuel-surcharge', 'demand-surcharge'],
  },
  {
    slug: 'additional-handling',
    name: 'Additional Handling',
    title: 'UPS additional handling surcharge: when it applies',
    h1: 'UPS Additional Handling charge: when it applies',
    description:
      'The weight, size and packaging rules that trigger a UPS Additional Handling charge, poly mailers over 18 in included, and the peak rate to January 2027.',
    keywords: ['UPS additional handling', 'UPS additional handling charge', 'UPS additional handling surcharge', 'UPS additional handling poly bag', 'UPS additional handling 50 lbs'],
    line: 'Packages over 50 lb, over 48 in long or 30 in on the second side, or not packed in corrugated cardboard.',
    definition: {
      text: 'UPS adds an Additional Handling charge to a package that requires special handling, as UPS determines in its sole discretion, based on weight, size or packaging. The rate is based on the greater of dimensional or actual weight and is subject to a minimum billable rate.',
      src: 'tariff',
      at: 'section 40.9',
    },
    applies: [
      { text: 'Actual weight greater than 50 lb for a domestic package, or greater than 55 lb for an international package.', src: 'tariff', at: 'section 40.9' },
      { text: 'Longest side over 48 inches, or second-longest side over 30 inches.', src: 'tariff', at: 'section 40.9' },
      { text: 'Length plus girth over 105 inches.', src: 'tariff', at: 'section 40.9' },
      { text: 'Cubic size greater than 10,368 cubic inches.', src: 'tariff', at: 'section 40.9' },
      { text: 'An article not fully encased in corrugated cardboard, including tires, or an outer container that is not corrugated cardboard: canvas, leather, metal, wood, hard plastic, soft plastic or expanded polystyrene.', src: 'tariff', at: 'section 40.9' },
      { text: 'A soft-sided pack, such as a poly bag or bubble mailer, over 18 inches along its longest side, over 14 inches along its second-longest side, or over 6 inches in height.', src: 'tariff', at: 'section 40.9' },
      { text: 'An outer container covered in shrink wrap or stretch wrap, or a package bound with metal, plastic or cloth banding, or with wheels, casters, handles or straps.', src: 'tariff', at: 'section 40.9' },
      { text: 'Cylindrical-like items such as barrels, buckets, drums, mailing tubes and pails, and packages routed through irregular sortation, including those 1 inch or less in height.', src: 'tariff', at: 'section 40.9' },
      { text: 'UPS states an Additional Handling charge will not be assessed when a Large Package Surcharge is applied.', src: 'avoid' },
      { text: 'During UPS Demand Periods, a separate Demand Surcharge applies to every package requiring Additional Handling on U.S. domestic shipments. The per-package amounts are in the table below.', src: 'demand', at: 'Section A' },
    ],
    figures: [
      {
        caption: 'Demand Surcharge per Additional Handling package, U.S. domestic',
        head: ['9/27/26 to 11/21/26', '11/22/26 to 12/26/26', '12/27/26 to 1/16/27'],
        rows: [['$8.75', '$11.90', '$8.75']],
        src: 'demand',
        at: 'Section A',
      },
    ],
    checkUps: [
      { text: 'Compare the package’s measured dimensions, weight and packaging with the criteria above. UPS lists Additional Handling among the common types of shipping charge correction, so it can be added after the label.', src: 'avoid' },
    ],
    checkReport: [
      'Additional Handling lines are grouped in the report’s Handling and large package bucket and added to the shipping cost of each order.',
      'The report lists packages billed at more than 110% of the weight on the label, which is where a box billed on its size shows up.',
    ],
    dispute: [],
    faq: [
      {
        q: 'What triggers a UPS Additional Handling charge?',
        a: 'Section 40.9 of the UPS Tariff (effective April 17, 2026) lists the triggers for domestic packages: actual weight over 50 lb, longest side over 48 inches or second-longest side over 30 inches, length plus girth over 105 inches, cubic size over 10,368 cubic inches, and packaging that is not corrugated cardboard, among others such as banding, shrink wrap and cylindrical items.',
      },
      {
        q: 'Does a poly mailer get a UPS Additional Handling charge?',
        a: 'It can. The Tariff lists a soft-sided pack, such as a poly bag or bubble mailer, that is over 18 inches along its longest side, over 14 inches along its second-longest side or over 6 inches in height (UPS Tariff section 40.9, effective April 17, 2026).',
      },
      {
        q: 'Can a package get both Additional Handling and a Large Package Surcharge?',
        a: 'No. UPS states an Additional Handling charge will not be assessed when a Large Package Surcharge is applied (UPS, How To Avoid Shipping Charge Corrections, checked December 9, 2026).',
      },
      {
        q: 'Is there a peak surcharge on Additional Handling?',
        a: 'Yes. UPS’s Demand Surcharge update dated November 17, 2026 applies a per-package Demand Surcharge to all packages requiring Additional Handling on U.S. domestic shipments: $8.75 from 9/27/26 to 11/21/26, $11.90 from 11/22/26 to 12/26/26 and $8.75 from 12/27/26 to 1/16/27.',
      },
    ],
    related: ['large-package-surcharge', 'dimensional-weight', 'over-maximum-limits', 'demand-surcharge'],
  },
  {
    slug: 'large-package-surcharge',
    name: 'Large Package Surcharge',
    title: 'UPS large package surcharge: size and weight limits',
    h1: 'UPS Large Package Surcharge: size and weight limits',
    description:
      'When a UPS package counts as a Large Package: length plus girth over 130 in, length over 96 in, over 110 lb. The 90 lb minimum and the 2026 peak rate.',
    keywords: ['UPS large package surcharge', 'UPS large package', 'UPS oversize package charge', 'UPS large package minimum billable weight', 'UPS length plus girth'],
    line: 'Length plus girth over 130 in, length over 96 in, weight over 110 lb or more than 17,280 cubic inches.',
    definition: {
      text: 'UPS applies a Large Package Surcharge to each package that is a Large Package by size or weight. The package is rated on the greater of dimensional or actual weight, subject to a minimum billable weight.',
      src: 'tariff',
      at: 'section 40.7',
    },
    applies: [
      { text: 'A domestic package is a Large Package when its length plus girth, that is length + (2 x width) + (2 x height), exceeds 130 inches, its length exceeds 96 inches, its weight is over 110 lb, or its cubic size is greater than 17,280 cubic inches.', src: 'tariff', at: 'section 40.7' },
      { text: 'For international shipments, a package is a Large Package when its length plus girth exceeds 130 inches.', src: 'tariff', at: 'section 40.7' },
      { text: 'The surcharge applies to each Large Package, including any package exceeding the maximum limits in section 3.1. It does not apply to UPS Authorized Return Service UPS Ground packages or Worldwide Express Freight shipments.', src: 'tariff', at: 'section 40.7' },
      { text: 'Large Packages are subject to a minimum billable weight of 90 lb (40 kg), except for UPS Ground with Freight Pricing.', src: 'avoid' },
      { text: 'UPS states an Additional Handling charge is not assessed when a Large Package Surcharge applies.', src: 'avoid' },
      { text: 'During UPS Demand Periods, a separate Demand Surcharge applies to every Large Package on U.S. domestic shipments. The per-package amounts are in the table below.', src: 'demand', at: 'Section A' },
    ],
    figures: [
      {
        caption: 'Demand Surcharge per Large Package, U.S. domestic',
        head: ['9/27/26 to 11/21/26', '11/22/26 to 12/26/26', '12/27/26 to 1/16/27'],
        rows: [['$96.25', '$117.50', '$96.25']],
        src: 'demand',
        at: 'Section A',
      },
    ],
    checkUps: [
      { text: 'Check the billed weight on the line against the 90 lb minimum billable weight UPS applies to Large Packages.', src: 'avoid' },
      { text: 'Measure length plus girth as length + (2 x width) + (2 x height) and compare it with the 130 inch threshold.', src: 'tariff', at: 'section 40.7' },
    ],
    checkReport: [
      'Large Package lines are grouped in the report’s Handling and large package bucket and added to the shipping cost of each order.',
      'The report lists packages billed at more than 110% of the weight on the label, which is where a 90 lb minimum on a lighter box shows up.',
    ],
    dispute: [],
    faq: [
      {
        q: 'What size package gets a UPS Large Package Surcharge?',
        a: 'A domestic package whose length plus girth exceeds 130 inches, whose length exceeds 96 inches, whose weight is over 110 lb, or whose cubic size is greater than 17,280 cubic inches (UPS Tariff section 40.7, effective April 17, 2026).',
      },
      {
        q: 'What is the minimum billable weight for a UPS Large Package?',
        a: '90 lb (40 kg), except for UPS Ground with Freight Pricing (UPS, How To Avoid Shipping Charge Corrections, checked December 9, 2026).',
      },
      {
        q: 'How does UPS calculate length plus girth?',
        a: 'Length plus (2 x width) plus (2 x height), as written in section 40.7 of the UPS Tariff, effective April 17, 2026.',
      },
      {
        q: 'Is there a peak surcharge on Large Packages?',
        a: 'Yes. UPS’s Demand Surcharge update dated November 17, 2026 applies a per-package Demand Surcharge to all Large Packages on U.S. domestic shipments: $96.25 from 9/27/26 to 11/21/26, $117.50 from 11/22/26 to 12/26/26 and $96.25 from 12/27/26 to 1/16/27.',
      },
    ],
    related: ['additional-handling', 'over-maximum-limits', 'dimensional-weight', 'demand-surcharge'],
  },
  {
    slug: 'over-maximum-limits',
    name: 'Over Maximum Limits',
    aka: ['Over Maximum Weight', 'Over Maximum Length', 'Over Maximum Size'],
    title: 'UPS over maximum limits charge: 150 lb and 165 in',
    h1: 'UPS Over Maximum Limits charges',
    description:
      'UPS Over Maximum Limits charges: packages over 150 lb, 108 inches long or 165 inches in length plus girth, what UPS bills, and the peak rate to Jan 2027.',
    keywords: ['UPS over maximum limits', 'UPS over maximum size', 'UPS over maximum weight', 'UPS maximum package size', 'UPS 150 lb limit'],
    line: 'Packages over 150 lb, 108 in long or 165 in in length plus girth, which UPS does not accept.',
    definition: {
      text: 'UPS does not accept packages over its small package weight or size limits. If such a package is found in the UPS system, it is charged Over Maximum Weight, Over Maximum Length or Over Maximum Size charges, in addition to other charges such as the Large Package Surcharge.',
      src: 'tariff',
      at: 'section 3.1',
    },
    applies: [
      { text: 'The limits are an actual weight of 150 lb, a length of 108 inches, and 165 inches of length plus girth, that is length + (2 x width) + (2 x height), measured as for billable weight.', src: 'tariff', at: 'section 3.1' },
      { text: 'A package over these limits found in the UPS system is subject to Over Maximum Weight, Over Maximum Length or Over Maximum Size charges, in addition to other charges including the Large Package Surcharge.', src: 'tariff', at: 'sections 3.1 and 40.8' },
      { text: 'UPS can also return the package to the shipper at the shipper’s expense.', src: 'tariff', at: 'section 3.1' },
      { text: 'UPS lists Over Maximum Size among the common types of shipping charge correction.', src: 'avoid' },
      { text: 'During UPS Demand Periods, a separate Demand Surcharge applies to every package over maximum limits on U.S. domestic shipments. The per-package amounts are in the table below.', src: 'demand', at: 'Section A' },
    ],
    figures: [
      {
        caption: 'Demand Surcharge per Over Maximum Limits package, U.S. domestic',
        head: ['9/27/26 to 11/21/26', '11/22/26 to 12/26/26', '12/27/26 to 1/16/27'],
        rows: [['$530', '$590', '$530']],
        src: 'demand',
        at: 'Section A',
      },
    ],
    checkUps: [
      { text: 'UPS’s support page gives the same limits: up to 150 lb, 165 inches in length and girth combined, and 108 inches in length. Packages over these limits are subject to an Over Maximum Limits charge.', src: 'avoid' },
    ],
    checkReport: [
      'Over maximum lines are grouped in the report’s Handling and large package bucket and added to the shipping cost of each order.',
    ],
    dispute: [],
    faq: [
      {
        q: 'What is the maximum size and weight for a UPS package?',
        a: '150 lb actual weight, 108 inches in length, and 165 inches in length plus girth combined (UPS Tariff section 3.1, effective April 17, 2026; UPS support page checked December 9, 2026).',
      },
      {
        q: 'What happens if a package is over UPS maximum limits?',
        a: 'UPS does not accept it for transport. If one is found in the UPS system it is subject to Over Maximum Weight, Over Maximum Length or Over Maximum Size charges, in addition to other charges including the Large Package Surcharge, and UPS can return it to the shipper at the shipper’s expense (UPS Tariff section 3.1).',
      },
      {
        q: 'Is there a peak surcharge on packages over maximum limits?',
        a: 'Yes. UPS’s Demand Surcharge update dated November 17, 2026 applies a per-package Demand Surcharge to all packages over maximum limits on U.S. domestic shipments: $530 from 9/27/26 to 11/21/26, $590 from 11/22/26 to 12/26/26 and $530 from 12/27/26 to 1/16/27.',
      },
    ],
    related: ['large-package-surcharge', 'additional-handling', 'shipping-charge-correction', 'demand-surcharge'],
  },
  {
    slug: 'shipping-charge-correction',
    name: 'Shipping Charge Correction',
    title: 'UPS shipping charge correction (adjustment) explained',
    h1: 'UPS shipping charge correction: the adjustment after you ship',
    description:
      'Why UPS added an adjustment after you shipped: what a shipping charge correction is, the common types, the audit fee and the 180-day limit to dispute it.',
    keywords: ['UPS shipping charge correction', 'UPS adjustment fee', 'UPS adjustment charge', 'UPS charged me more than the label', 'UPS shipping charge correction dispute', 'UPS audit fee', 'UPS weight correction'],
    line: 'Charges UPS adds after auditing a package’s weight, dimensions, service or address type.',
    definition: {
      text: 'UPS reserves the right to audit any package, shipment or invoice and to bill for charges based on the characteristics of, and services requested for, the shipments actually tendered: weight, dimensions, service and the charges that apply. UPS may increase, adjust or assess charges based on the audit, and an audit fee may be assessed for shipping charge corrections.',
      src: 'tariff',
      at: 'section 52',
    },
    applies: [
      { text: 'UPS may audit any package, shipment or invoice to verify service selection, dimensions, weight and the applicability of any charges. The Tariff notes that package dimensions may change in transit.', src: 'tariff', at: 'section 52' },
      { text: 'UPS may weigh and measure using any method it deems appropriate, including multidimensional measuring devices, and may increase, adjust or assess charges based on the audit.', src: 'tariff', at: 'section 52' },
      { text: 'An audit fee may be assessed for shipping charge corrections, as set forth in the effective UPS Rates.', src: 'tariff', at: 'section 52' },
      { text: 'UPS lists the common correction types as Dimensional Weight, Additional Handling, Residential Surcharge, Incorrect Weight, Over Maximum Size and Large Package Surcharges.', src: 'avoid' },
      { text: 'Incorrect Weight corrections occur when the weight of a package is different from the weight indicated at the time of shipping.', src: 'avoid' },
    ],
    checkUps: [
      { text: 'UPS advises rounding any fraction of a pound up to the next full pound when entering the weight.', src: 'avoid' },
    ],
    checkReport: [
      'Weight and size corrections are grouped in their own bucket and counted in the report’s Charged after the label total, with their share of your UPS spend.',
      'The report lists packages billed at more than 110% of the weight on the label, set against the weight you entered.',
      'Each correction is added to the shipping cost of the order it belongs to, so you can see which orders it landed on.',
    ],
    dispute: [
      { text: 'The Tariff states that a right to challenge an invoiced amount is conditioned on strict compliance with these notice requirements; failure to comply constitutes agreement to pay.', src: 'tariff', at: 'section 53.1' },
    ],
    faq: [
      {
        q: 'What is a UPS shipping charge correction?',
        a: 'A charge UPS adds after auditing a package. Section 52 of the UPS Tariff (effective April 17, 2026) lets UPS audit any package, shipment or invoice to verify service selection, dimensions, weight and the applicability of charges, and bill based on what was actually tendered. UPS lists the common types as Dimensional Weight, Additional Handling, Residential Surcharge, Incorrect Weight, Over Maximum Size and Large Package Surcharges.',
      },
      {
        q: 'Why did UPS add an adjustment to my invoice after I shipped?',
        a: 'UPS reserves the right to audit any package, shipment or invoice and to bill for the characteristics of the shipment actually tendered: weight, dimensions, service and the charges that apply. When the audit finds a difference, UPS may increase, adjust or assess charges, and those show up on the invoice after the label was bought (UPS Tariff, section 52, effective April 17, 2026).',
      },
      {
        q: 'Does UPS charge a fee for a shipping charge correction?',
        a: 'It may. Section 52 of the UPS Tariff says an audit fee may be assessed for shipping charge corrections, as set forth in the effective UPS Rates.',
      },
      {
        q: 'How long do I have to dispute a UPS shipping charge correction?',
        a: '180 days. Section 53.1(a) of the UPS Tariff (effective April 17, 2026) says a request for an invoice adjustment, shipping charge corrections included, must be received by UPS within 180 days of receiving the contested invoice, or any billing dispute is waived.',
      },
    ],
    related: ['dimensional-weight', 'address-correction', 'residential-surcharge', 'additional-handling'],
  },
  {
    slug: 'address-correction',
    name: 'Address Correction',
    title: 'UPS address correction fee: when UPS charges it',
    h1: 'UPS address correction charge: when it applies',
    description:
      'When UPS charges an address correction fee: P.O. boxes, missing suite or unit numbers, old addresses, wrong ZIP codes. Why the shipper always pays it.',
    keywords: ['UPS address correction', 'UPS address correction fee', 'UPS address correction charge', 'UPS address correction who pays', 'UPS incorrect address charge'],
    line: 'Charged to the shipper when UPS corrects or completes an incorrect or incomplete address.',
    definition: {
      text: 'When a shipment has an incorrect or incomplete address, UPS makes reasonable efforts to find the correct one, attempts delivery, and on request gives the corrected address to the shipper. An address correction charge is assessed to the shipper for the correction or completion.',
      src: 'tariff',
      at: 'section 32',
    },
    applies: [
      { text: 'Examples of an incorrect or incomplete address include, but are not limited to, P.O. Boxes, missing suite, apartment or unit numbers, old addresses, and missing or incorrect ZIP codes.', src: 'tariff', at: 'section 32' },
      { text: 'An address correction charge will be assessed to the shipper for an address correction or completion.', src: 'tariff', at: 'section 32' },
      { text: 'Regardless of the billing option selected, some charges, including address correction charges, are billed to the shipper.', src: 'tariff', at: 'section 46' },
    ],
    checkUps: [],
    checkReport: [
      'Address correction lines are grouped in the report’s Address corrections bucket and counted in the Charged after the label total.',
      'Each one is added to the shipping cost of the order it belongs to, so you can see which orders had an address fixed.',
    ],
    dispute: [],
    faq: [
      {
        q: 'What is a UPS address correction charge?',
        a: 'A charge assessed to the shipper when UPS corrects or completes an incorrect or incomplete address. Section 32 of the UPS Tariff (effective April 17, 2026) gives P.O. Boxes, missing suite, apartment or unit numbers, old addresses and missing or incorrect ZIP codes as examples.',
      },
      {
        q: 'Who pays the UPS address correction fee?',
        a: 'The shipper. Section 46 of the UPS Tariff says that regardless of the billing option selected, some charges, including address correction charges, are billed to the shipper.',
      },
      DISPUTE_FAQ('address correction charge'),
    ],
    related: ['residential-surcharge', 'delivery-area-surcharge', 'shipping-charge-correction', 'fuel-surcharge'],
  },
  {
    slug: 'demand-surcharge',
    name: 'Demand Surcharge',
    aka: ['Peak Surcharge', 'Peak/Demand Surcharge'],
    title: 'UPS peak season (demand) surcharge to January 2027',
    h1: 'UPS Demand Surcharge (peak surcharge): rates to January 2027',
    description:
      'The UPS Demand Surcharge, also called the peak surcharge: which packages it applies to and the per-package rates for each period up to January 16, 2027.',
    keywords: ['UPS demand surcharge', 'UPS peak season surcharge', 'UPS peak surcharge', 'UPS peak surcharge 2026', 'UPS holiday surcharge', 'UPS ground residential peak surcharge', 'UPS large package peak surcharge'],
    line: 'Per-package surcharges during UPS Demand Periods, by service and package type, cumulative with other charges.',
    definition: {
      text: 'UPS applies one or more Demand Surcharges to certain packages tendered during a Demand Period. They apply cumulatively if a package meets more than one criterion, and in addition to any other applicable charges.',
      src: 'tariff',
      at: 'section 41',
    },
    applies: [
      { text: 'No waiver, discount or reduction of Demand Surcharges applies unless UPS agrees in writing with specific written reference to the Demand Surcharges.', src: 'tariff', at: 'section 41' },
      { text: 'The Tariff treats Peak Surcharge and Peak/Demand Surcharge as interchangeable terms for the same charge.', src: 'tariff' },
      { text: 'Section A of the November 17, 2026 update applies a Demand Surcharge to all packages requiring Additional Handling, all Large Packages and all packages over maximum limits, for all U.S. domestic shipments.', src: 'demand', at: 'Section A' },
      { text: 'Section B applies to UPS Air, UPS Ground Residential and UPS Ground Saver packages.', src: 'demand', at: 'Section B' },
      { text: 'Customers billed for more than 20,000 packages in any week following October 2025 are charged under separate Higher Volume Shipper tables, based on weekly volume as a percentage of baseline volume.', src: 'demand', at: 'Section B' },
    ],
    figures: [
      {
        caption: 'Section A: per package, U.S. domestic',
        head: ['Package type', '9/27/26 to 11/21/26', '11/22/26 to 12/26/26', '12/27/26 to 1/16/27'],
        rows: [
          ['Additional Handling', '$8.75', '$11.90', '$8.75'],
          ['Large Package Surcharge', '$96.25', '$117.50', '$96.25'],
          ['Over Maximum Limits', '$530', '$590', '$530'],
        ],
        src: 'demand',
        at: 'Section A',
      },
      {
        caption: 'Section B: per package, shippers below the Higher Volume Shipper threshold',
        head: ['Service', '10/25/26 to 11/21/26', '11/22/26 to 12/26/26', '12/27/26 to 1/16/27'],
        rows: [
          ['UPS Ground Saver', '$0.50', '$0.75', '$0.50'],
          ['UPS Ground Residential', '$0.50', '$0.75', '$0.50'],
          ['UPS Next Day Air', '$1.35', '$2.50', '$1.35'],
          ['All Other UPS Air', '$1.35', '$2.50', '$1.35'],
        ],
        src: 'demand',
        at: 'Section B',
        note: 'UPS states Demand Surcharges are subject to change. Check the current UPS document before relying on these figures.',
      },
    ],
    checkUps: [
      { text: 'Match the ship date of each package to the period columns in the tables, and its service or package type to the rows.', src: 'demand' },
    ],
    checkReport: [
      'Demand and peak lines are grouped in the report’s Peak and demand surcharges bucket and added to the shipping cost of each order.',
    ],
    dispute: [],
    faq: [
      {
        q: 'Is a UPS peak surcharge the same as a demand surcharge?',
        a: 'Yes. The UPS Tariff (effective April 17, 2026) treats Peak Surcharge and Peak/Demand Surcharge as interchangeable terms. UPS’s current notice calls them Demand Surcharges.',
      },
      {
        q: 'How much is the UPS Ground Residential demand surcharge?',
        a: 'Per package, from UPS’s update dated November 17, 2026: $0.50 from 10/25/26 to 11/21/26, $0.75 from 11/22/26 to 12/26/26 and $0.50 from 12/27/26 to 1/16/27. UPS Ground Saver has the same amounts. Customers billed for more than 20,000 packages in any week following October 2025 are charged under separate Higher Volume Shipper tables.',
      },
      {
        q: 'Which packages get a UPS demand surcharge?',
        a: 'Under the November 17, 2026 update: all U.S. domestic packages requiring Additional Handling, all Large Packages and all packages over maximum limits (Section A), and UPS Air, UPS Ground Residential and UPS Ground Saver packages (Section B). Section 41 of the Tariff says they apply cumulatively when a package meets more than one criterion.',
      },
      {
        q: 'Can a UPS demand surcharge be waived?',
        a: 'Section 41 of the UPS Tariff (effective April 17, 2026) says no waiver, discount or reduction applies unless UPS agrees in writing with specific written reference to the Demand Surcharges.',
      },
    ],
    related: ['additional-handling', 'large-package-surcharge', 'residential-surcharge', 'fuel-surcharge'],
  },
  {
    slug: 'dimensional-weight',
    name: 'Dimensional Weight',
    title: 'UPS dim weight: formula and divisors 139 and 166',
    h1: 'UPS dimensional weight: the formula and the divisor',
    description:
      'How UPS calculates dimensional weight: length x width x height divided by 139 for Daily Rates or 166 for Retail Rates, rounded up to the next whole pound.',
    keywords: ['UPS dimensional weight', 'UPS dim weight calculator', 'UPS dim divisor', 'UPS 139 divisor', 'UPS billable weight'],
    line: 'Length x width x height divided by 139 for Daily Rates or 166 for Retail Rates, rounded up to the next pound.',
    definition: {
      text: 'Dimensional weight reflects the space a package occupies relative to its actual weight. UPS uses it to calculate shipping costs when a package is large relative to its weight.',
      src: 'dims',
    },
    applies: [
      { text: 'Dimensional Weight = (L x W x H) / Divisor. Measure in inches, multiply length by width by height for the cubic size, divide by the divisor to get pounds, and increase any fraction to the next whole pound.', src: 'dims' },
      { text: 'The divisor varies by rate type: 139 for Daily Rates and 166 for Retail Rates.', src: 'dims' },
      { text: 'Round each dimension up to the next whole inch: UPS gives 1.01 to 1.99 inches as rounding to 2.', src: 'dims' },
      { text: 'Dimensional weight may apply to all UPS domestic and international package services.', src: 'dims' },
      { text: 'The rate for Large Packages and Additional Handling packages is based on the greater of dimensional or actual weight.', src: 'tariff', at: 'sections 40.7 and 40.9' },
      { text: 'UPS lists Dimensional Weight among the common types of shipping charge correction.', src: 'avoid' },
    ],
    checkUps: [
      { text: 'Recompute the dimensional weight from the box size with the divisor for your rate type, round up to the next pound, and compare it with the billed weight on the invoice line.', src: 'dims' },
    ],
    checkReport: [
      'The report lists packages billed at more than 110% of the weight on the label, which is usually dimensional weight, with their total cost.',
      'Dimensional weight corrections land in the Weight and size corrections bucket and count toward the Charged after the label total.',
    ],
    dispute: [
    ],
    faq: [
      {
        q: 'How does UPS calculate dimensional weight?',
        a: 'Length x width x height in inches, divided by the divisor for your rate type, with any fraction increased to the next whole pound. Each dimension is rounded up to the next whole inch (UPS shipping dimensions and weight page, checked December 9, 2026).',
      },
      {
        q: 'What is the UPS dim divisor?',
        a: '139 for Daily Rates and 166 for Retail Rates, according to UPS’s shipping dimensions and weight page, checked December 9, 2026.',
      },
      {
        q: 'Does dimensional weight apply to UPS Ground?',
        a: 'UPS states dimensional weight may apply to all UPS domestic and international package services (UPS shipping dimensions and weight page, checked December 9, 2026).',
      },
    ],
    related: ['shipping-charge-correction', 'additional-handling', 'large-package-surcharge', 'fuel-surcharge'],
  },
]

export const SURCHARGE_INDEX_PATH = '/afterlabel/ups-surcharges'
export const surchargePath = (slug: string) => `${SURCHARGE_INDEX_PATH}/${slug}`
export const surchargeBySlug = (slug: string) => SURCHARGES.find((s) => s.slug === slug)

/** Every source a page cites, in first-use order, the dispute route and the guarantee included. */
export function sourcesOf(s: Surcharge): SourceId[] {
  const facts: { src: SourceId }[] = [s.definition, ...s.applies, ...(s.figures ?? []), ...s.checkUps, ...s.dispute, ...DISPUTE, GUARANTEE]
  return [...new Set(facts.map((f) => f.src))]
}
