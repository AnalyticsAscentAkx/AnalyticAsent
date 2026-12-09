// Synced from afterlabel packages/engine/src/insights.ts at 85f3d10eac1c51e90043621aa36dffc2c8300552 (2026-12-09). Do not edit here: change it in the afterlabel repo and run scripts/sync-afterlabel.sh.
/* eslint-disable */
import { norm } from "./csv";
import { BUCKET, CATEGORY_ADJUSTMENT, classifyLine } from "./classify";
import { HEAVY_RATIO } from "./analyse";
import type { ChargeLine, Report } from "./types";

// Savings estimates, plain-sentence insights and chart series, all from the merchant's own invoice lines.
// No UPS rate card and no invented rate: every assumed parameter is a named constant below, and each
// lever says in words how it was worked out and which of these constants it used.

// Address corrections: share avoidable by checking the address before the label.
/** Low end of the share of address correction charges avoided by checking addresses before the label. */
export const ADDRESS_AVOID_LOW = 0.7;
/** High end: every address correction avoided. */
export const ADDRESS_AVOID_HIGH = 1;

// Dimensional weight: share of the size premium a right-sized box captures.
/** Low end of the share of the dimensional weight premium a right-sized box captures. */
export const DIM_CAPTURE_LOW = 0.3;
/** High end of that share. */
export const DIM_CAPTURE_HIGH = 0.7;

// Air to ground: share of air packages that could move to Ground.
/** Low end of the share of air packages assumed to move to Ground. */
export const AIR_SHIFT_LOW = 0.1;
/** High end of that share. */
export const AIR_SHIFT_HIGH = 0.3;
/** A zone needs at least this many Ground packages before its Ground cost per pound is used. */
export const AIR_MIN_GROUND_PACKAGES = 5;

// Disputes.
/** UPS Tariff section 53.1(a): an invoice adjustment request must reach UPS within 180 days of the invoice. */
export const DISPUTE_WINDOW_DAYS = 180;
/** Low end of the share of disputable corrections recovered. Uncertain: no outcome data yet. */
export const DISPUTE_RECOVERY_LOW = 0;
/** High end of that share. Uncertain: no outcome data yet. */
export const DISPUTE_RECOVERY_HIGH = 0.2;

/** Points in the entered against billed weight chart, at most. */
export const WEIGHT_POINTS_MAX = 400;
/** Sentences in `insights`, at most. */
export const INSIGHTS_MAX = 5;
/** The top-spend insight needs at least this many packages. */
export const INSIGHT_MIN_PACKAGES = 20;
/** Share of packages in the top-spend insight. */
export const TOP_SHARE = 0.1;

export type ServiceMode = "air" | "ground" | "other";

/** UPS service names, tested in this order (first match wins), with how each one travels. */
export const SERVICES: readonly { name: string; re: RegExp; mode: ServiceMode }[] = [
  { name: "Next Day Air Early", re: /next day air early/i, mode: "air" },
  { name: "Next Day Air Saver", re: /next day air saver/i, mode: "air" },
  { name: "Next Day Air", re: /next day air/i, mode: "air" },
  { name: "2nd Day Air A.M.", re: /2nd day air a\.?\s?m\b/i, mode: "air" },
  { name: "2nd Day Air", re: /2nd day air/i, mode: "air" },
  { name: "3 Day Select", re: /3 day select/i, mode: "other" },
  { name: "Worldwide Express Plus", re: /worldwide express plus/i, mode: "air" },
  { name: "Worldwide Express", re: /worldwide express/i, mode: "air" },
  { name: "Worldwide Saver", re: /worldwide saver/i, mode: "air" },
  { name: "Worldwide Expedited", re: /worldwide expedited/i, mode: "other" },
  { name: "Ground Saver", re: /ground saver/i, mode: "ground" },
  { name: "SurePost", re: /surepost/i, mode: "ground" },
  { name: "Standard", re: /\bstandard\b/i, mode: "ground" },
  { name: "Ground", re: /\bground\b/i, mode: "ground" },
];

/** The service Ground cost per pound is taken from in the air-to-ground lever. */
export const GROUND_BASELINE = "Ground";

/** Domestic services UPS lists the Service Guarantee as active for (ups.com UPS Service Guarantee page, checked 2026-12-09). */
export const GUARANTEE_SERVICES: ReadonlySet<string> = new Set(["Next Day Air Early", "Next Day Air", "Next Day Air Saver", "2nd Day Air A.M."]);

export type LeverId = "address-corrections" | "dimensional-weight" | "air-to-ground" | "disputable-corrections" | "duplicates" | "service-guarantee";

export interface SavingsLever {
  id: LeverId;
  title: string;
  /** Whole dollars. */
  low: number;
  /** Whole dollars. */
  high: number;
  /** One plain sentence: how the figure was computed. */
  basis: string;
  /** Each assumed parameter with its value. */
  assumption: string;
  /** Whole dollars the lever applies to, before any assumed share. */
  eligibleAmount: number;
  /** Packages or charge lines the lever counted (the basis says which). */
  count: number;
  /** True when the lever only applies to small-package (parcel) lines. */
  parcelOnly: boolean;
}

export interface Savings {
  levers: SavingsLever[];
  /** Sum of the levers' low and high. Each charge line is counted by at most one lever. */
  total: { low: number; high: number };
  insights: string[];
  /** No parcel lines at all: only freight (or nothing). Surfaces hide parcel-only levers and charts. */
  freightOnly: boolean;
}

export interface WeekPoint {
  /** ISO week, e.g. 2026-W36. */
  week: string;
  /** Monday of that week, ISO date. */
  start: string;
  /** Charges at the label (not corrections after it). */
  base: number;
  /** Corrections after the label. */
  corrections: number;
}

export interface GroupPoint {
  label: string;
  packages: number;
  cost: number;
  perPackage: number;
}

export interface WeightPoint {
  entered: number;
  billed: number;
  /** Billed above HEAVY_RATIO times entered. */
  heavy: boolean;
}

export interface ChartSeries {
  weekly: WeekPoint[];
  /** Spend on lines whose invoice date could not be read, so it is in no week. */
  undated: number;
  byZone: GroupPoint[];
  byService: GroupPoint[];
  weights: { points: WeightPoint[]; total: number; heavy: number };
}

// ------------------------------------------------------------------------------------------------ helpers

const DAY_MS = 86_400_000;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Reads an invoice date: ISO (2026-09-03, optional time) or US (09/03/2026). Returns UTC ms or null. */
export function parseInvoiceDate(s: string): number | null {
  const t = (s ?? "").trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return utc(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/);
  if (m) return utc(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1], +m[2]);
  return null;
}

function utc(y: number, mo: number, d: number): number | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const v = Date.UTC(y, mo - 1, d);
  return new Date(v).getUTCDate() === d ? v : null;
}

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const longDay = (ms: number) => { const d = new Date(ms); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };

/** ISO week key and its Monday. */
export function isoWeek(ms: number): { week: string; start: number } {
  const start = ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY_MS;
  const thursday = new Date(start + 3 * DAY_MS);
  const year = thursday.getUTCFullYear();
  const n = 1 + Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / DAY_MS / 7);
  return { week: `${year}-W${String(n).padStart(2, "0")}`, start };
}

/** The UPS service a name or description refers to, or null. */
export function serviceOf(text: string): { name: string; mode: ServiceMode } | null {
  const s = SERVICES.find((x) => x.re.test(text ?? ""));
  return s ? { name: s.name, mode: s.mode } : null;
}

const dollars = (v: number) => Math.round(v);
const usd = (v: number) => "$" + Math.round(v).toLocaleString("en-US");
const pctWhole = (v: number) => `${Math.round(v * 100)}%`;
const cents = (v: number) => Math.round(v * 100) / 100;
const plural = (n: number, one: string, many = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const verb = (n: number, one: string, many: string) => (n === 1 ? one : many);

interface Work {
  line: ChargeLine;
  bucket: string;
  adjustment: boolean;
  pkg: string;
  date: number | null;
}

interface Pkg {
  key: string;
  entered: number;
  billed: number;
  /** Base-bucket lines that are not corrections: the transportation charge. */
  transport: number;
  transportLines: Work[];
  cost: number;
  zone: string;
  service: string;
  mode: ServiceMode;
  residential: boolean;
}

/** Carrier-cost lines with a non-zero amount. Duties and taxes (pass-through) are dropped here. */
function workLines(lines: ChargeLine[]): Work[] {
  const out: Work[] = [];
  for (const line of lines) {
    if (!line.net) continue;
    const c = classifyLine(line);
    if (c.passThrough) continue;
    out.push({ line, bucket: c.bucket, adjustment: c.adjustment, pkg: norm(line.trackingNo || line.leadTrackingNo), date: parseInvoiceDate(line.invoiceDate) });
  }
  return out;
}

/** Parcel packages, keyed like analyse() keys them. Freight lines are left out. */
function packagesOf(work: Work[]): Map<string, Pkg> {
  const pk = new Map<string, Pkg>();
  for (const w of work) {
    if (w.line.freight || !w.pkg) continue;
    const p = pk.get(w.pkg) ?? { key: w.pkg, entered: 0, billed: 0, transport: 0, transportLines: [], cost: 0, zone: "", service: "", mode: "other" as ServiceMode, residential: false };
    p.entered = Math.max(p.entered, w.line.enteredWeight);
    p.billed = Math.max(p.billed, w.line.billedWeight);
    p.cost += w.line.net;
    if (!p.zone && w.line.zone) p.zone = w.line.zone.trim();
    if (w.bucket === BUCKET.RESIDENTIAL) p.residential = true;
    const transport = w.bucket === BUCKET.BASE && !w.adjustment;
    if (transport) { p.transport += w.line.net; p.transportLines.push(w); }
    if (!p.service) {
      const named = w.line.serviceLevel ? serviceOf(w.line.serviceLevel) ?? { name: w.line.serviceLevel.trim(), mode: "other" as ServiceMode } : null;
      const fromDesc = transport ? serviceOf(w.line.description) : null;
      const s = named ?? fromDesc;
      if (s) { p.service = s.name; p.mode = s.mode; }
    }
    pk.set(w.pkg, p);
  }
  return pk;
}

const sum = (ws: Work[]) => ws.reduce((s, w) => s + w.line.net, 0);
const isHeavy = (p: { entered: number; billed: number }) => p.entered > 0 && p.billed > p.entered * HEAVY_RATIO;

// ------------------------------------------------------------------------------------------------ savings

/**
 * Estimated savings levers, a total and up to five factual sentences, from the invoice lines alone.
 *
 * No double counting: each charge line is claimed by at most one lever, in this order. Duplicates
 * claim the extra copies; address corrections claim address correction lines; disputable
 * corrections claim the remaining correction lines; dimensional weight and air to ground use only
 * transportation lines, and a package counted in dimensional weight is left out of air to ground.
 * The service guarantee lever has no dollar estimate. So the total is the plain sum of the levers.
 */
export function estimateSavings(lines: ChargeLine[], report?: Report): Savings {
  const work = workLines(lines);
  const parcel = work.filter((w) => !w.line.freight);
  const pk = packagesOf(work);
  const claimed = new Set<Work>();
  const levers: SavingsLever[] = [];

  // Duplicates: same package, invoice (or invoice date), charge code, description and amount, more than once.
  const groups = new Map<string, Work[]>();
  for (const w of work) {
    if (!w.pkg || w.line.net <= 0) continue;
    const k = [w.pkg, w.line.invoiceId || w.line.invoiceDate, w.line.chargeCode, w.line.description.trim().toLowerCase(), w.line.net.toFixed(2)].join("\u0001");
    const g = groups.get(k) ?? [];
    g.push(w);
    groups.set(k, g);
  }
  const extra = [...groups.values()].filter((g) => g.length > 1).flatMap((g) => g.slice(1));
  extra.forEach((w) => claimed.add(w));
  const dup = sum(extra);
  levers.push({
    id: "duplicates", title: "Duplicate charge lines", low: dollars(dup), high: dollars(dup), eligibleAmount: dollars(dup), count: extra.length, parcelOnly: false,
    basis: `${plural(extra.length, "charge line")} ${verb(extra.length, "repeats", "repeat")} another line on the same package and invoice with the same charge and amount, totalling ${usd(dup)}; check each one before disputing it.`,
    assumption: "Every repeated copy is assumed to be billed in error (low and high are the same).",
  });

  // Address corrections.
  const addr = parcel.filter((w) => w.bucket === BUCKET.ADDRESS_CORRECTION && !claimed.has(w));
  addr.forEach((w) => claimed.add(w));
  const addrAmt = Math.max(0, sum(addr));
  levers.push({
    id: "address-corrections", title: "Address corrections", low: dollars(addrAmt * ADDRESS_AVOID_LOW), high: dollars(addrAmt * ADDRESS_AVOID_HIGH), eligibleAmount: dollars(addrAmt), count: addr.length, parcelOnly: true,
    basis: `${plural(addr.length, "address correction charge")} ${verb(addr.length, "totals", "total")} ${usd(addrAmt)}; checking the address before the label is printed avoids most of them.`,
    assumption: `Share avoided: ${pctWhole(ADDRESS_AVOID_LOW)} (low) to ${pctWhole(ADDRESS_AVOID_HIGH)} (high).`,
  });

  // Disputable corrections: remaining correction lines invoiced within the 180-day window of the latest invoice date.
  const dated = work.map((w) => w.date).filter((d): d is number => d !== null);
  const latest = dated.length ? Math.max(...dated) : null;
  const corr = parcel.filter((w) => (w.bucket === BUCKET.CORRECTION || w.line.chargeCategory.toUpperCase() === CATEGORY_ADJUSTMENT) && !claimed.has(w) && w.line.net > 0);
  const inWindow = latest === null ? [] : corr.filter((w) => w.date !== null && latest - w.date <= DISPUTE_WINDOW_DAYS * DAY_MS);
  inWindow.forEach((w) => claimed.add(w));
  const disp = sum(inWindow);
  levers.push({
    id: "disputable-corrections", title: "Corrections still open to dispute", low: dollars(disp * DISPUTE_RECOVERY_LOW), high: dollars(disp * DISPUTE_RECOVERY_HIGH), eligibleAmount: dollars(disp), count: inWindow.length, parcelOnly: true,
    basis: latest === null
      ? "The invoice dates could not be read, so no correction could be placed inside the 180-day dispute window."
      : `${plural(inWindow.length, "shipping charge correction")} totalling ${usd(disp)} ${verb(inWindow.length, "was", "were")} invoiced within ${DISPUTE_WINDOW_DAYS} days of the latest invoice date in this file (${longDay(latest)}); UPS Tariff section 53.1(a) allows a dispute within ${DISPUTE_WINDOW_DAYS} days of the invoice.`,
    assumption: `Share recovered: ${pctWhole(DISPUTE_RECOVERY_LOW)} (low) to ${pctWhole(DISPUTE_RECOVERY_HIGH)} (high). This range is uncertain: there is no data yet on how often UPS refunds a disputed correction.`,
  });

  // Dimensional weight: heavy packages' transportation charge, scaled by the share of billed weight above entered.
  const heavy = [...pk.values()].filter((p) => isHeavy(p) && p.transport > 0);
  let premium = 0;
  for (const p of heavy) {
    premium += p.transport * (p.billed - p.entered) / p.billed;
    p.transportLines.forEach((w) => claimed.add(w));
  }
  const heavyKeys = new Set(heavy.map((p) => p.key));
  levers.push({
    id: "dimensional-weight", title: "Packages billed on size", low: dollars(premium * DIM_CAPTURE_LOW), high: dollars(premium * DIM_CAPTURE_HIGH), eligibleAmount: dollars(premium), count: heavy.length, parcelOnly: true,
    basis: `${plural(heavy.length, "package")} ${verb(heavy.length, "was", "were")} billed at more than ${Math.round(HEAVY_RATIO * 100)}% of the entered weight; billing each at its entered weight would save about ${usd(premium)}, estimated as its transportation charge times (billed minus entered) over billed weight, a weight-proportional approximation.`,
    assumption: `Share of that premium a right-sized box captures: ${pctWhole(DIM_CAPTURE_LOW)} (low) to ${pctWhole(DIM_CAPTURE_HIGH)} (high). Transportation cost is assumed to scale with billed weight.`,
  });

  // Air to ground: per zone, air packages repriced at that zone's Ground cost per billed pound.
  const byZone = new Map<string, Pkg[]>();
  for (const p of pk.values()) {
    if (!p.zone) continue;
    const g = byZone.get(p.zone) ?? [];
    g.push(p);
    byZone.set(p.zone, g);
  }
  let airSave = 0, airCount = 0, zonesUsed = 0;
  for (const ps of byZone.values()) {
    const ground = ps.filter((p) => p.service === GROUND_BASELINE && p.billed > 0 && p.transport > 0);
    if (ground.length < AIR_MIN_GROUND_PACKAGES) continue;
    const perLb = ground.reduce((s, p) => s + p.transport, 0) / ground.reduce((s, p) => s + p.billed, 0);
    const air = ps.filter((p) => p.mode === "air" && p.billed > 0 && p.transport > 0 && !heavyKeys.has(p.key));
    if (!air.length) continue;
    zonesUsed++;
    for (const p of air) {
      airCount++;
      airSave += Math.max(0, p.transport - p.billed * perLb);
    }
  }
  levers.push({
    id: "air-to-ground", title: "Air packages that could go by Ground", low: dollars(airSave * AIR_SHIFT_LOW), high: dollars(airSave * AIR_SHIFT_HIGH), eligibleAmount: dollars(airSave), count: airCount, parcelOnly: true,
    basis: airCount
      ? `${plural(airCount, "air package")} in ${plural(zonesUsed, "zone")} would have cost ${usd(airSave)} less at the Ground cost per billed pound of the same zone in this file; Ground is slower, so this trades delivery time for cost.`
      : `No zone in this file has both air packages and at least ${AIR_MIN_GROUND_PACKAGES} Ground packages to compare them with.`,
    assumption: `Share of air packages moved to Ground: ${pctWhole(AIR_SHIFT_LOW)} (low) to ${pctWhole(AIR_SHIFT_HIGH)} (high). Zones need at least ${AIR_MIN_GROUND_PACKAGES} Ground packages. Transportation charges only; surcharges are left out.`,
  });

  // Service guarantee: what was spent on guaranteed services. No estimate.
  const guaranteed = [...pk.values()].filter((p) => GUARANTEE_SERVICES.has(p.service));
  const gAmt = guaranteed.reduce((s, p) => s + p.cost, 0);
  levers.push({
    id: "service-guarantee", title: "Late deliveries on guaranteed services", low: 0, high: 0, eligibleAmount: dollars(Math.max(0, gAmt)), count: guaranteed.length, parcelOnly: true,
    basis: `${plural(guaranteed.length, "package")} costing ${usd(gAmt)} went by a service on the UPS Service Guarantee active list; late deliveries on these may qualify for a refund, so check their tracking.`,
    assumption: "No share of late deliveries is assumed, so there is no dollar estimate.",
  });

  const order: LeverId[] = ["address-corrections", "dimensional-weight", "air-to-ground", "disputable-corrections", "duplicates", "service-guarantee"];
  levers.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const total = levers.reduce((t, l) => ({ low: t.low + l.low, high: t.high + l.high }), { low: 0, high: 0 });
  const freightOnly = parcel.length === 0;
  return { levers, total, insights: insightsOf(work, pk, freightOnly, report), freightOnly };
}

// ------------------------------------------------------------------------------------------------ insights

function insightsOf(work: Work[], pk: Map<string, Pkg>, freightOnly: boolean, report?: Report): string[] {
  const out: string[] = [];
  const pkgs = [...pk.values()];
  // Shares are of the report's UPS spend when given, else of the spend on these packages.
  const spend = report?.totals.spend || pkgs.reduce((s, p) => s + p.cost, 0) || work.reduce((s, w) => s + w.line.net, 0);
  const of = report?.totals.spend ? "UPS spend in this file" : "package spend";

  if (pkgs.length >= INSIGHT_MIN_PACKAGES && spend > 0) {
    const n = Math.ceil(pkgs.length * TOP_SHARE);
    const top = [...pkgs].sort((a, b) => b.cost - a.cost).slice(0, n).reduce((s, p) => s + p.cost, 0);
    out.push(`The ${pctWhole(TOP_SHARE)} most expensive packages (${n.toLocaleString("en-US")} of ${pkgs.length.toLocaleString("en-US")}) are ${pctWhole(top / spend)} of ${of}.`);
  }

  const zones = groupBy(pkgs.filter((p) => p.zone), (p) => p.zone);
  if (zones.length >= 2 && spend > 0) {
    const z = zones.sort((a, b) => b.cost - a.cost)[0];
    out.push(`Zone ${z.label} cost the most: ${usd(z.cost)}, ${pctWhole(z.cost / spend)} of ${of}, across ${plural(z.packages, "package")}.`);
  }

  const weeks = new Map<number, { amt: number; lines: number }>();
  for (const w of work) {
    if (!w.adjustment || w.date === null || w.line.net <= 0) continue;
    const { start } = isoWeek(w.date);
    const e = weeks.get(start) ?? { amt: 0, lines: 0 };
    e.amt += w.line.net; e.lines++;
    weeks.set(start, e);
  }
  if (weeks.size >= 2) {
    const [start, e] = [...weeks.entries()].sort((a, b) => b[1].amt - a[1].amt || a[0] - b[0])[0];
    out.push(`The week starting ${longDay(start)} had the most corrections after the label: ${usd(e.amt)} on ${plural(e.lines, "line")}.`);
  }

  if (pkgs.length) {
    const res = pkgs.filter((p) => p.residential).length;
    if (res) out.push(`${pctWhole(res / pkgs.length)} of packages (${res.toLocaleString("en-US")} of ${pkgs.length.toLocaleString("en-US")}) carried a residential surcharge.`);
  }

  const services = groupBy(pkgs.filter((p) => p.service), (p) => p.service);
  if (services.length >= 2) {
    const s = services.sort((a, b) => b.perPackage - a.perPackage);
    out.push(`${s[0].label} averaged ${usd(s[0].perPackage)} per package, against ${usd(s[s.length - 1].perPackage)} for ${s[s.length - 1].label}.`);
  } else if (freightOnly) {
    const ships = new Map<string, number>();
    for (const w of work) if (w.pkg) ships.set(w.pkg, (ships.get(w.pkg) ?? 0) + w.line.net);
    if (ships.size) {
      const total = [...ships.values()].reduce((a, b) => a + b, 0);
      out.push(`${plural(ships.size, "shipment")} cost ${usd(total)} in carrier charges, ${usd(total / ships.size)} per shipment on average.`);
    }
  } else if (pkgs.length) {
    const sorted = pkgs.map((p) => p.cost).sort((a, b) => a - b);
    const mid = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    out.push(`The median package cost ${usd(mid)}; the most expensive cost ${usd(sorted[sorted.length - 1])}.`);
  }
  return out.slice(0, INSIGHTS_MAX);
}

function groupBy(pkgs: Pkg[], key: (p: Pkg) => string): GroupPoint[] {
  const m = new Map<string, { packages: number; cost: number }>();
  for (const p of pkgs) {
    const e = m.get(key(p)) ?? { packages: 0, cost: 0 };
    e.packages++; e.cost += p.cost;
    m.set(key(p), e);
  }
  return [...m.entries()].map(([label, e]) => ({ label, packages: e.packages, cost: cents(e.cost), perPackage: cents(e.cost / e.packages) }));
}

// ------------------------------------------------------------------------------------------------ charts

const zoneOrder = (a: GroupPoint, b: GroupPoint) => {
  const x = parseFloat(a.label), y = parseFloat(b.label);
  return Number.isFinite(x) && Number.isFinite(y) && x !== y ? x - y : a.label.localeCompare(b.label);
};

/** Series for the report's charts. Weekly spend covers every carrier-cost line; the rest are parcel only. */
export function chartSeries(lines: ChargeLine[]): ChartSeries {
  const work = workLines(lines);
  const weeks = new Map<string, WeekPoint>();
  let undated = 0;
  for (const w of work) {
    if (w.date === null) { undated += w.line.net; continue; }
    const { week, start } = isoWeek(w.date);
    const e = weeks.get(week) ?? { week, start: isoDay(start), base: 0, corrections: 0 };
    if (w.adjustment) e.corrections += w.line.net; else e.base += w.line.net;
    weeks.set(week, e);
  }
  const weekly = [...weeks.values()].sort((a, b) => a.start.localeCompare(b.start)).map((e) => ({ ...e, base: cents(e.base), corrections: cents(e.corrections) }));

  const pkgs = [...packagesOf(work).values()];
  const byZone = groupBy(pkgs.filter((p) => p.zone), (p) => p.zone).sort(zoneOrder);
  const byService = groupBy(pkgs.filter((p) => p.service), (p) => p.service).sort((a, b) => b.packages - a.packages || a.label.localeCompare(b.label));

  // Deterministic sample: packages sorted by key, then evenly spaced picks.
  const weighed = pkgs.filter((p) => p.entered > 0 && p.billed > 0).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const n = weighed.length;
  const picks = n <= WEIGHT_POINTS_MAX ? weighed : Array.from({ length: WEIGHT_POINTS_MAX }, (_, i) => weighed[Math.floor((i * n) / WEIGHT_POINTS_MAX)]);
  return {
    weekly,
    undated: cents(undated),
    byZone,
    byService,
    weights: { points: picks.map((p) => ({ entered: p.entered, billed: p.billed, heavy: isHeavy(p) })), total: n, heavy: weighed.filter(isHeavy).length },
  };
}
