import { requireFinite } from '@/lib/validate'

export type Coupling = 'good' | 'fair' | 'poor'
export type DurationBand = '1' | '2' | '8'

/** Frequency (lifts/min) and the three duration multipliers from the NIOSH applications manual. */
const FREQUENCY_ROWS: { rate: number; short: number; mid: number; long: number }[] = [
  { rate: 0.2, short: 1, mid: 0.95, long: 0.85 },
  { rate: 1, short: 0.94, mid: 0.88, long: 0.75 },
  { rate: 2, short: 0.91, mid: 0.84, long: 0.65 },
  { rate: 3, short: 0.88, mid: 0.79, long: 0.55 },
  { rate: 4, short: 0.84, mid: 0.72, long: 0.45 },
  { rate: 5, short: 0.8, mid: 0.6, long: 0.35 },
  { rate: 6, short: 0.75, mid: 0.5, long: 0.27 },
  { rate: 8, short: 0.6, mid: 0.35, long: 0.18 },
  { rate: 10, short: 0.45, mid: 0.26, long: 0.13 },
  { rate: 12, short: 0.37, mid: 0.21, long: 0 },
  { rate: 15, short: 0.28, mid: 0, long: 0 },
]

const COUPLING: Record<Coupling, number> = { good: 1, fair: 0.95, poor: 0.9 }

export type NioshInput = {
  /** Horizontal location, m. */
  horizontal: number
  /** Vertical location, m. */
  vertical: number
  /** Vertical travel, m. */
  travel: number
  /** Asymmetry, radians. */
  asymmetry: number
  liftsPerMinute: number
  duration: DurationBand
  coupling: Coupling
  /** Actual load, kg. */
  loadKg: number
}

function frequencyMultiplier(rate: number, duration: DurationBand): number {
  const row = FREQUENCY_ROWS.find((entry) => rate <= entry.rate) ?? FREQUENCY_ROWS[FREQUENCY_ROWS.length - 1]
  if (rate > 15) throw new Error('Frequency is above the NIOSH table (15 lifts per minute).')
  if (duration === '1') return row.short
  if (duration === '2') return row.mid
  return row.long
}

/**
 * Revised NIOSH lifting equation. Distances are metres and are converted to centimetres
 * for the published multipliers. RWL is kilograms. LI above 1 fails the NIOSH recommendation.
 */
export function nioshLift(input: NioshInput): {
  rwl: number
  li: number
  hm: number
  vm: number
  dm: number
  am: number
  fm: number
  cm: number
} {
  const hCm = requireFinite('Horizontal location', input.horizontal) * 100
  const vCm = requireFinite('Vertical location', input.vertical) * 100
  const dCm = Math.max(requireFinite('Travel', input.travel) * 100, 25)
  const aDeg = Math.abs(requireFinite('Asymmetry', input.asymmetry)) * (180 / Math.PI)
  const rate = requireFinite('Frequency', input.liftsPerMinute, { min: 0 })
  const load = requireFinite('Load', input.loadKg, { min: 0 })
  if (hCm < 25 || hCm > 63) throw new Error('Horizontal location must be from 25 cm to 63 cm.')
  if (vCm < 0 || vCm > 175) throw new Error('Vertical location must be from 0 cm to 175 cm.')
  if (aDeg > 135) throw new Error('Asymmetry must be at most 135 degrees.')
  const hm = 25 / hCm
  const vm = 1 - 0.003 * Math.abs(vCm - 75)
  const dm = 0.82 + 4.5 / dCm
  const am = 1 - 0.0032 * aDeg
  const fm = frequencyMultiplier(Math.max(rate, 0.2), input.duration)
  if (fm === 0) throw new Error('That frequency and duration are outside the NIOSH frequency table.')
  const cm = COUPLING[input.coupling]
  const rwl = 23 * hm * vm * dm * am * fm * cm
  return { rwl, li: load === 0 ? 0 : load / rwl, hm, vm, dm, am, fm, cm }
}
