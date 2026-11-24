import { requireFinite } from '@/lib/validate'

const K1: Record<number, number> = { 2: 0.8862, 3: 0.5908 }
const K2: Record<number, number> = { 2: 0.7071, 3: 0.5231 }
const K3: Record<number, number> = {
  2: 0.7071,
  3: 0.5231,
  4: 0.4467,
  5: 0.403,
  6: 0.3742,
  7: 0.3534,
  8: 0.3375,
  9: 0.3249,
  10: 0.3146,
}

function range(values: number[]): number {
  return Math.max(...values) - Math.min(...values)
}

/**
 * AIAG average-and-range gage study.
 * `readings[operator][part][trial]`.
 * Percent of tolerance uses 6 × GRR / tolerance, and the stated bands are 10% and 30%.
 */
export function gageRange(readings: number[][][], tolerance: number): {
  ev: number
  av: number
  grr: number
  pv: number
  percentTolerance: number
  ndc: number
} {
  const operators = readings.length
  const parts = readings[0]?.length ?? 0
  const trials = readings[0]?.[0]?.length ?? 0
  if (!(operators === 2 || operators === 3)) throw new Error('Use 2 or 3 operators.')
  if (parts < 2 || parts > 10) throw new Error('Use 2 to 10 parts.')
  if (!(trials === 2 || trials === 3)) throw new Error('Use 2 or 3 trials.')
  const width = requireFinite('Tolerance width', tolerance)
  if (!(width > 0)) throw new Error('Tolerance width must be positive.')
  const ranges: number[] = []
  const operatorMeans: number[] = []
  const partMeans: number[] = []
  for (let part = 0; part < parts; part += 1) partMeans.push(0)
  for (const operator of readings) {
    if (operator.length !== parts) throw new Error('Every operator needs the same parts.')
    const flat: number[] = []
    for (let part = 0; part < parts; part += 1) {
      const trial = operator[part]
      if (!trial || trial.length !== trials) throw new Error('Every part needs the same number of trials.')
      const values = trial.map((value, index) => requireFinite(`Reading ${index + 1}`, value))
      ranges.push(range(values))
      const partMean = values.reduce((sum, value) => sum + value, 0) / trials
      partMeans[part] += partMean / operators
      flat.push(...values)
    }
    operatorMeans.push(flat.reduce((sum, value) => sum + value, 0) / flat.length)
  }
  const averageRange = ranges.reduce((sum, value) => sum + value, 0) / ranges.length
  const ev = averageRange * K1[trials]
  const xDiff = range(operatorMeans)
  const avRaw = (xDiff * K2[operators]) ** 2 - ev ** 2 / (parts * trials)
  const av = Math.sqrt(Math.max(0, avRaw))
  const grr = Math.sqrt(ev ** 2 + av ** 2)
  const pv = range(partMeans) * K3[parts]
  const percentTolerance = (100 * 6 * grr) / width
  const ndc = pv === 0 || grr === 0 ? 0 : Math.floor(1.41 * (pv / grr))
  return { ev, av, grr, pv, percentTolerance, ndc }
}
