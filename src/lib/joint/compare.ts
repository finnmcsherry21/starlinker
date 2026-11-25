import { jointFromFields } from '@/lib/joint/fromFields'
import type { JointResult } from '@/lib/joint/analyze'

export type ComparedColumn = { name: string; inputs: Record<string, string>; summary: string }

/** Keys whose values are not the same in every column are marked different. */
export function compareColumns(columns: ComparedColumn[]): { key: string; values: string[]; different: boolean }[] {
  if (columns.length < 2) throw new Error('Compare at least two joints.')
  if (columns.length > 3) throw new Error('Compare at most three joints.')
  const keys = [...new Set(columns.flatMap((column) => Object.keys(column.inputs)))].sort()
  return keys.map((key) => {
    const values = columns.map((column) => column.inputs[key] ?? '')
    return { key, values, different: new Set(values).size > 1 }
  })
}

export type ComparedMetric = {
  key: string
  label: string
  unit: string
  /** Display strings, already rounded. */
  values: string[]
  numbers: (number | null)[]
  /** Each column minus the first, in the same rounding. */
  deltas: string[]
  /** Index of the worst finite value. Null when the row has no worst direction. */
  worst: number | null
}

type MetricSpec = {
  key: string
  label: string
  unit: string
  digits: number
  worst: 'low' | 'high' | null
  read: (result: JointResult) => number
}

const METRICS: MetricSpec[] = [
  { key: 'kb', label: 'Bolt stiffness kb', unit: 'GN/m', digits: 3, worst: null, read: (result) => result.kb / 1e9 },
  { key: 'km', label: 'Member stiffness km', unit: 'GN/m', digits: 3, worst: null, read: (result) => result.km / 1e9 },
  { key: 'c', label: 'Joint factor C', unit: '', digits: 3, worst: null, read: (result) => result.c },
  { key: 'preloadMin', label: 'Preload minimum', unit: 'kN', digits: 2, worst: 'low', read: (result) => result.preloadMin / 1000 },
  { key: 'preloadNominal', label: 'Preload nominal', unit: 'kN', digits: 2, worst: null, read: (result) => result.preloadNominal / 1000 },
  { key: 'preloadMax', label: 'Preload maximum', unit: 'kN', digits: 2, worst: 'high', read: (result) => result.preloadMax / 1000 },
  { key: 'yield', label: 'Yield margin', unit: '', digits: 2, worst: 'low', read: (result) => critical(result).yieldMargin },
  { key: 'ultimate', label: 'Ultimate margin', unit: '', digits: 2, worst: 'low', read: (result) => critical(result).ultimateMargin },
  { key: 'separation', label: 'Separation margin', unit: '', digits: 2, worst: 'low', read: (result) => critical(result).separationMargin },
  { key: 'slip', label: 'Slip margin', unit: '', digits: 2, worst: 'low', read: (result) => critical(result).slipMargin },
  { key: 'bearing', label: 'Bearing margin', unit: '', digits: 2, worst: 'low', read: (result) => critical(result).bearingMargin },
  { key: 'fatigue', label: 'Fatigue margin', unit: '', digits: 2, worst: 'low', read: (result) => critical(result).fatigueMargin },
]

function critical(result: JointResult) {
  return result.bolts.find((bolt) => bolt.critical) ?? result.bolts[0]
}

function show(value: number, digits: number): string {
  if (!Number.isFinite(value)) return '∞'
  return value.toFixed(digits)
}

/** Computed results for two or three saved joints, with the difference from the first column. */
export function compareJointResults(columns: ComparedColumn[]): ComparedMetric[] {
  if (columns.length < 2) throw new Error('Compare at least two joints.')
  if (columns.length > 3) throw new Error('Compare at most three joints.')
  const solved = columns.map((column) => {
    try {
      return jointFromFields(column.inputs)
    } catch {
      return null
    }
  })
  return METRICS.map((metric) => {
    const numbers = solved.map((result) => {
      if (!result || !critical(result)) return null
      const value = metric.read(result)
      return Number.isFinite(value) || value === Number.POSITIVE_INFINITY ? value : null
    })
    const finite = numbers.flatMap((value, index) => (value == null ? [] : [{ index, value }]))
    let worst: number | null = null
    if (metric.worst && finite.length >= 2) {
      const pick = metric.worst === 'low'
        ? finite.reduce((best, entry) => (entry.value < best.value ? entry : best))
        : finite.reduce((best, entry) => (entry.value > best.value ? entry : best))
      const tied = finite.filter((entry) => entry.value === pick.value)
      worst = tied.length === 1 ? pick.index : null
    }
    const first = numbers[0]
    return {
      key: metric.key,
      label: metric.label,
      unit: metric.unit,
      values: numbers.map((value) => (value == null ? '—' : show(value, metric.digits))),
      numbers,
      deltas: numbers.map((value, index) => {
        if (index === 0 || value == null || first == null) return ''
        const delta = value - first
        return `${delta > 0 ? '+' : ''}${show(delta, metric.digits)}`
      }),
      worst,
    }
  })
}
