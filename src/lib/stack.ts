import { requireFinite } from '@/lib/validate'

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
  let worstPlus = 0
  let worstMinus = 0
  let plusSquares = 0
  let minusSquares = 0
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
    worstPlus += plus
    worstMinus += minus
    plusSquares += plus ** 2
    minusSquares += minus ** 2
    const span = Math.max(plus, minus)
    if (span > dominantTol) {
      dominantTol = span
      dominant = row.name || null
    }
  }
  const rssPlus = Math.sqrt(plusSquares)
  const rssMinus = Math.sqrt(minusSquares)
  const worst = Math.max(worstPlus, worstMinus)
  const rss = Math.max(rssPlus, rssMinus)
  return {
    nominal,
    worst,
    rss,
    worstMin: nominal - worstMinus,
    worstMax: nominal + worstPlus,
    rssMin: nominal - rssMinus,
    rssMax: nominal + rssPlus,
    dominant,
  }
}

/** Fraction of the RSS variance, t² / Σt². */
export function stackShares(rows: StackContributor[]): { name: string; share: number }[] {
  const result = toleranceStack(rows)
  const total = result.rss ** 2
  return rows.map((row) => {
    const span = Math.max(row.plus ?? row.tolerance, row.minus ?? row.tolerance)
    return { name: row.name, share: total === 0 ? 0 : span ** 2 / total }
  })
}
