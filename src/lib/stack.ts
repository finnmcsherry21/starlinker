import { parseLooseNumber, requireFinite } from '@/lib/validate'

export type StackContributor = {
  name: string
  /** Signed nominal along the stack, in the same unit for every row. */
  nominal: number
  /** Absolute half-width of a symmetric tolerance. Must be ≥ 0. */
  tolerance: number
  /** Extra metal above nominal. Defaults to the symmetric tolerance. */
  plus?: number
  /** Missing metal below nominal. Defaults to the symmetric tolerance. */
  minus?: number
  /** +1 adds the nominal, −1 subtracts it. Tolerance always opens the gap. */
  direction: 1 | -1
}

export type StackResult = {
  nominal: number
  worst: number
  rss: number
  worstMin: number
  worstMax: number
  rssMin: number
  rssMax: number
  dominant: string | null
}

/** One-dimensional stack. Worst case sums the tolerances. RSS is the root-sum-square. */
export function toleranceStack(rows: StackContributor[]): StackResult {
  if (rows.length === 0) {
    return { nominal: 0, worst: 0, rss: 0, worstMin: 0, worstMax: 0, rssMin: 0, rssMax: 0, dominant: null }
  }
  let nominal = 0
  let mean = 0
  let worstPlus = 0
  let worstMinus = 0
  let plusSquares = 0
  let dominant: string | null = null
  let dominantTol = -1
  for (const row of rows) {
    requireFinite(row.name || 'Nominal', row.nominal)
    requireFinite(`${row.name || 'Row'} tolerance`, row.tolerance, { min: 0 })
    const plus = row.plus ?? row.tolerance
    const minus = row.minus ?? row.tolerance
    requireFinite(`${row.name || 'Row'} plus`, plus, { min: 0 })
    requireFinite(`${row.name || 'Row'} minus`, minus, { min: 0 })
    if (row.direction !== 1 && row.direction !== -1) throw new Error('Each contributor needs a direction of + or −.')
    nominal += row.direction * row.nominal
    mean += row.direction * (row.nominal + (plus - minus) / 2)
    if (row.direction === 1) {
      worstPlus += plus
      worstMinus += minus
    } else {
      worstPlus += minus
      worstMinus += plus
    }
    const half = (plus + minus) / 2
    plusSquares += half ** 2
    const span = Math.max(plus, minus)
    if (span > dominantTol) {
      dominantTol = span
      dominant = row.name || null
    }
  }
  const worst = Math.max(worstPlus, worstMinus)
  const rss = Math.sqrt(plusSquares)
  return {
    nominal,
    worst,
    rss,
    worstMin: nominal - worstMinus,
    worstMax: nominal + worstPlus,
    rssMin: mean - rss,
    rssMax: mean + rss,
    dominant,
  }
}

/** Message for one stack cell. Null means the cell is usable. */
export function stackInputError(raw: string, label: string, minimum?: number): string | null {
  let value: number
  try {
    value = parseLooseNumber(raw, label)
  } catch (caught) {
    return caught instanceof Error ? caught.message : `${label} is not a number.`
  }
  if (minimum != null && value < minimum) return `${label} must be at least ${minimum}.`
  return null
}

/** Fraction of the RSS variance, t² / Σt². */
export function stackShares(rows: StackContributor[]): { name: string; share: number }[] {
  const result = toleranceStack(rows)
  const total = result.rss ** 2
  return rows.map((row) => {
    const plus = row.plus ?? row.tolerance
    const minus = row.minus ?? row.tolerance
    const half = (plus + minus) / 2
    return { name: row.name, share: total === 0 ? 0 : half ** 2 / total }
  })
}
