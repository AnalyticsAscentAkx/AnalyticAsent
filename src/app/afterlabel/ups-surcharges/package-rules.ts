// UPS's published size and weight rules for a US domestic package, as quoted with sources on the
// surcharge pages (src/lib/afterlabel/surcharges.ts, read 2026-12-09). Pure, so the tests can call it.

export const DIVISOR = { daily: 139, retail: 166 } as const

/** Each rule: the test, and the wording shown when it is met. */
export const RULES = {
  handling: [
    { hit: (p: Pkg) => p.weight > 50, text: 'actual weight over 50 lb' },
    { hit: (p: Pkg) => p.length > 48, text: 'longest side over 48 in' },
    { hit: (p: Pkg) => p.second > 30, text: 'second-longest side over 30 in' },
    { hit: (p: Pkg) => p.girth > 105, text: 'length plus girth over 105 in' },
    { hit: (p: Pkg) => p.cubic > 10368, text: 'cubic size over 10,368 cu in' },
  ],
  large: [
    { hit: (p: Pkg) => p.girth > 130, text: 'length plus girth over 130 in' },
    { hit: (p: Pkg) => p.length > 96, text: 'length over 96 in' },
    { hit: (p: Pkg) => p.weight > 110, text: 'weight over 110 lb' },
    { hit: (p: Pkg) => p.cubic > 17280, text: 'cubic size over 17,280 cu in' },
  ],
  over: [
    { hit: (p: Pkg) => p.weight > 150, text: 'actual weight over 150 lb' },
    { hit: (p: Pkg) => p.length > 108, text: 'length over 108 in' },
    { hit: (p: Pkg) => p.girth > 165, text: 'length plus girth over 165 in' },
  ],
}

export interface Pkg {
  length: number
  second: number
  third: number
  weight: number
  cubic: number
  girth: number
  dim: number
  billable: number
}

/** UPS rounds each dimension up to the next whole inch and any fraction of a pound up. */
export function measure(dims: number[], weight: number, divisor: number): Pkg {
  const [length, second, third] = dims.map((d) => Math.ceil(d)).sort((a, b) => b - a)
  const cubic = length * second * third
  const dim = Math.ceil(cubic / divisor)
  const w = Math.ceil(weight)
  return { length, second, third, weight: w, cubic, girth: length + 2 * second + 2 * third, dim, billable: Math.max(w, dim) }
}
