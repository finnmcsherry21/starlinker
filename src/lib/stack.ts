import { requireFinite } from '@/lib/validate'

export type StackContributor = {
  name: string
  /** Signed nominal along the stack, in the same unit for every row. */
  nominal: number
  /** Absolute half-width of a symmetric tolerance. Must be ≥ 0. */
  tolerance: number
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
  let worst = 0
  let sumSquares = 0
  let dominant: string | null = null
  let dominantTol = -1
  for (const row of rows) {
    requireFinite(row.name || 'Nominal', row.nominal)
    requireFinite(`${row.name || 'Row'} tolerance`, row.tolerance, { min: 0 })
    if (row.direction !== 1 && row.direction !== -1) throw new Error('Each contributor needs a direction of + or −.')
    nominal += row.direction * row.nominal
    worst += row.tolerance
    sumSquares += row.tolerance ** 2
    if (row.tolerance > dominantTol) {
      dominantTol = row.tolerance
      dominant = row.name || null
    }
  }
  const rss = Math.sqrt(sumSquares)
  return {
    nominal,
    worst,
    rss,
    worstMin: nominal - worst,
    worstMax: nominal + worst,
    rssMin: nominal - rss,
    rssMax: nominal + rss,
    dominant,
  }
}

/** Fraction of the RSS variance, t² / Σt². */
export function stackShares(rows: StackContributor[]): { name: string; share: number }[] {
  const result = toleranceStack(rows)
  const total = result.rss ** 2
  return rows.map((row) => ({ name: row.name, share: total === 0 ? 0 : row.tolerance ** 2 / total }))
}
