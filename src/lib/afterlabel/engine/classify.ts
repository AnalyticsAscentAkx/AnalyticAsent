// Synced from afterlabel packages/engine/src/classify.ts at 85f3d10eac1c51e90043621aa36dffc2c8300552 (2026-12-09). Do not edit here: change it in the afterlabel repo and run scripts/sync-afterlabel.sh.
/* eslint-disable */
import type { ChargeLine } from "./types";

/** Named bucket constants. Labels are what the merchant sees. */
export const BUCKET = {
  FUEL: "Fuel surcharge",
  ADDRESS_CORRECTION: "Address corrections",
  RESIDENTIAL: "Residential surcharge",
  DELIVERY_AREA: "Delivery area surcharge",
  HANDLING: "Handling and large package",
  PEAK: "Peak and demand surcharges",
  CORRECTION: "Weight and size corrections",
  RETURNS: "Returns",
  BASE: "Base freight and other",
  // Freight (UPS Supply Chain Solutions) buckets. Only lines marked `freight` land here.
  FREIGHT: "Air freight and other",
  FREIGHT_SURCHARGE: "Freight fuel and security surcharges",
  BROKERAGE: "Customs brokerage",
  FREIGHT_FEES: "Freight handling and fees",
  DUTIES_TAXES: "Duties and taxes (pass-through)",
} as const;

export type Bucket = (typeof BUCKET)[keyof typeof BUCKET];

/** Buckets that count as "adjustment after label". Also true for category ADJ whatever the bucket. */
export const ADJ_BUCKETS: ReadonlySet<string> = new Set<string>([
  BUCKET.ADDRESS_CORRECTION,
  BUCKET.CORRECTION,
]);

/** Money the carrier collects for someone else (customs authorities). Not carrier cost. */
export const PASS_THROUGH_BUCKETS: ReadonlySet<string> = new Set<string>([BUCKET.DUTIES_TAXES]);

export const CATEGORY_ADJUSTMENT = "ADJ";
export const CATEGORY_RETURN = "RTN";

/**
 * Charge code first, description second (see the brief, section 5).
 * TODO: fill from the UPS published charge code list once the fixtures are in.
 * Left empty on purpose: no codes are invented here.
 */
export const UPS_CHARGE_CODE_BUCKETS: Readonly<Record<string, Bucket>> = {};

/**
 * UPS Charge Classification Code values (250 column layout, from the public sample's data).
 * Only FSC maps to a bucket by itself; the others are too coarse (ACC covers residential, address
 * correction, delivery area...) so they fall through to the description rules.
 */
export const CLASS = {
  FRT: "FRT", // transportation
  FSC: "FSC", // fuel
  ACC: "ACC", // accessorial
  TAX: "TAX",
  GOV: "GOV",
  BRK: "BRK", // brokerage
  EXM: "EXM", // exemptions
  MSC: "MSC", // miscellaneous
  INF: "INF", // informational
} as const;

// Description rules, tested in this order. Order matters (first match wins).
export const FUEL_RE = /fuel/;
export const ADDRESS_CORRECTION_RE = /address correction/;
export const RESIDENTIAL_RE = /residential surcharge|^residential/;
export const DELIVERY_AREA_RE = /delivery area|remote area|extended area/;
export const HANDLING_RE = /additional handling|large package|over ?max|oversize/;
export const PEAK_RE = /peak|demand surcharge/;
export const CORRECTION_RE = /correction|audit|dimension|adjust/;
export const RETURNS_RE = /return/;

// Freight rules, tested in this order. The fee for advancing duties is carrier cost, so it is
// checked before duties and taxes; brokerage before the general fee rule.
export const FREIGHT_ADVANCE_FEE_RE = /disbursement|advancement/;
export const DUTIES_TAXES_RE = /\bdut(y|ies)\b|\btax(es)?\b|\bvat\b|\bgst\b|excise/;
export const BROKERAGE_RE = /brokerage|customs|clearance|\bentry\b/;
export const FREIGHT_SURCHARGE_RE = /fuel|security|screening|war risk|peak/;
export const FREIGHT_FEES_RE = /handling|terminal|pick ?up|collection|delivery|liftgate|transfer|documentation|storage|\bfee\b/;

export function freightBucketOf(description: string, classification = ""): Bucket {
  const d = description.toLowerCase();
  if (FREIGHT_ADVANCE_FEE_RE.test(d)) return BUCKET.FREIGHT_FEES;
  if (classification === CLASS.TAX || classification === CLASS.GOV || DUTIES_TAXES_RE.test(d)) return BUCKET.DUTIES_TAXES;
  if (classification === CLASS.BRK || BROKERAGE_RE.test(d)) return BUCKET.BROKERAGE;
  if (classification === CLASS.FSC || FREIGHT_SURCHARGE_RE.test(d)) return BUCKET.FREIGHT_SURCHARGE;
  if (FREIGHT_FEES_RE.test(d)) return BUCKET.FREIGHT_FEES;
  return BUCKET.FREIGHT;
}

export function bucketOf(description: string, category: string, chargeCode = "", classification = ""): Bucket {
  const byCode = chargeCode ? UPS_CHARGE_CODE_BUCKETS[chargeCode] : undefined;
  if (byCode) return byCode;
  if (classification === CLASS.FSC) return BUCKET.FUEL;
  const d = description.toLowerCase();
  if (FUEL_RE.test(d)) return BUCKET.FUEL;
  if (ADDRESS_CORRECTION_RE.test(d)) return BUCKET.ADDRESS_CORRECTION;
  if (RESIDENTIAL_RE.test(d)) return BUCKET.RESIDENTIAL;
  if (DELIVERY_AREA_RE.test(d)) return BUCKET.DELIVERY_AREA;
  if (HANDLING_RE.test(d)) return BUCKET.HANDLING;
  if (PEAK_RE.test(d)) return BUCKET.PEAK;
  if (CORRECTION_RE.test(d) || category === CATEGORY_ADJUSTMENT) return BUCKET.CORRECTION;
  if (category === CATEGORY_RETURN || RETURNS_RE.test(d)) return BUCKET.RETURNS;
  return BUCKET.BASE;
}

export function isAdjustment(category: string, bucket: string): boolean {
  return category === CATEGORY_ADJUSTMENT || ADJ_BUCKETS.has(bucket);
}

export function classifyLine(line: ChargeLine): { bucket: Bucket; adjustment: boolean; passThrough: boolean } {
  const category = line.chargeCategory.toUpperCase();
  const bucket = line.freight
    ? freightBucketOf(line.description, line.chargeClassification ?? "")
    : bucketOf(line.description, category, line.chargeCode, line.chargeClassification ?? "");
  return { bucket, adjustment: isAdjustment(category, bucket), passThrough: PASS_THROUGH_BUCKETS.has(bucket) };
}
