import { GRADES, type ThreadSize } from '@/lib/bolts'

/**
 * Fastener sizes for a joint study. Coarse rows match the bolts calculator.
 * Fine and UNF pitches are the common ISO and Unified series, not a full catalog.
 * Lengths are the usual stock list. A custom length is still allowed.
 */

export const JOINT_THREADS: ThreadSize[] = [
  { id: 'm3', system: 'metric', label: 'M3 × 0.5', nominal: 3, pitch: 0.5, unit: 'mm' },
  { id: 'm4', system: 'metric', label: 'M4 × 0.7', nominal: 4, pitch: 0.7, unit: 'mm' },
  { id: 'm5', system: 'metric', label: 'M5 × 0.8', nominal: 5, pitch: 0.8, unit: 'mm' },
  { id: 'm6', system: 'metric', label: 'M6 × 1', nominal: 6, pitch: 1, unit: 'mm' },
  { id: 'm8', system: 'metric', label: 'M8 × 1.25', nominal: 8, pitch: 1.25, unit: 'mm' },
  { id: 'm8x1', system: 'metric', label: 'M8 × 1', nominal: 8, pitch: 1, unit: 'mm' },
  { id: 'm10', system: 'metric', label: 'M10 × 1.5', nominal: 10, pitch: 1.5, unit: 'mm' },
  { id: 'm10x1.25', system: 'metric', label: 'M10 × 1.25', nominal: 10, pitch: 1.25, unit: 'mm' },
  { id: 'm10x1', system: 'metric', label: 'M10 × 1', nominal: 10, pitch: 1, unit: 'mm' },
  { id: 'm12', system: 'metric', label: 'M12 × 1.75', nominal: 12, pitch: 1.75, unit: 'mm' },
  { id: 'm12x1.5', system: 'metric', label: 'M12 × 1.5', nominal: 12, pitch: 1.5, unit: 'mm' },
  { id: 'm12x1.25', system: 'metric', label: 'M12 × 1.25', nominal: 12, pitch: 1.25, unit: 'mm' },
  { id: 'm14', system: 'metric', label: 'M14 × 2', nominal: 14, pitch: 2, unit: 'mm' },
  { id: 'm16', system: 'metric', label: 'M16 × 2', nominal: 16, pitch: 2, unit: 'mm' },
  { id: 'm16x1.5', system: 'metric', label: 'M16 × 1.5', nominal: 16, pitch: 1.5, unit: 'mm' },
  { id: 'm20', system: 'metric', label: 'M20 × 2.5', nominal: 20, pitch: 2.5, unit: 'mm' },
  { id: 'm20x1.5', system: 'metric', label: 'M20 × 1.5', nominal: 20, pitch: 1.5, unit: 'mm' },
  { id: 'm24', system: 'metric', label: 'M24 × 3', nominal: 24, pitch: 3, unit: 'mm' },
  { id: 'm24x2', system: 'metric', label: 'M24 × 2', nominal: 24, pitch: 2, unit: 'mm' },
  { id: '8-32', system: 'inch', label: '#8-32 UNC', nominal: 0.164, pitch: 32, unit: 'in' },
  { id: '10-24', system: 'inch', label: '#10-24 UNC', nominal: 0.19, pitch: 24, unit: 'in' },
  { id: '10-32', system: 'inch', label: '#10-32 UNF', nominal: 0.19, pitch: 32, unit: 'in' },
  { id: '1/4-20', system: 'inch', label: '1/4-20 UNC', nominal: 0.25, pitch: 20, unit: 'in' },
  { id: '1/4-28', system: 'inch', label: '1/4-28 UNF', nominal: 0.25, pitch: 28, unit: 'in' },
  { id: '5/16-18', system: 'inch', label: '5/16-18 UNC', nominal: 0.3125, pitch: 18, unit: 'in' },
  { id: '5/16-24', system: 'inch', label: '5/16-24 UNF', nominal: 0.3125, pitch: 24, unit: 'in' },
  { id: '3/8-16', system: 'inch', label: '3/8-16 UNC', nominal: 0.375, pitch: 16, unit: 'in' },
  { id: '3/8-24', system: 'inch', label: '3/8-24 UNF', nominal: 0.375, pitch: 24, unit: 'in' },
  { id: '1/2-13', system: 'inch', label: '1/2-13 UNC', nominal: 0.5, pitch: 13, unit: 'in' },
  { id: '1/2-20', system: 'inch', label: '1/2-20 UNF', nominal: 0.5, pitch: 20, unit: 'in' },
  { id: '5/8-11', system: 'inch', label: '5/8-11 UNC', nominal: 0.625, pitch: 11, unit: 'in' },
  { id: '5/8-18', system: 'inch', label: '5/8-18 UNF', nominal: 0.625, pitch: 18, unit: 'in' },
  { id: '3/4-10', system: 'inch', label: '3/4-10 UNC', nominal: 0.75, pitch: 10, unit: 'in' },
  { id: '3/4-16', system: 'inch', label: '3/4-16 UNF', nominal: 0.75, pitch: 16, unit: 'in' },
]

export const METRIC_LENGTHS_MM = [12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100, 120]
export const INCH_LENGTHS_IN = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4, 5, 6]

/** ISO 7089 plain washers, normal series, for the sizes checked against the standard. */
export const ISO_WASHERS: { threadId: string; idM: number; odM: number; thicknessM: number }[] = [
  { threadId: 'm6', idM: 6.4, odM: 12, thicknessM: 1.6 },
  { threadId: 'm8', idM: 8.4, odM: 16, thicknessM: 1.6 },
  { threadId: 'm8x1', idM: 8.4, odM: 16, thicknessM: 1.6 },
  { threadId: 'm10', idM: 10.5, odM: 20, thicknessM: 2 },
  { threadId: 'm10x1.25', idM: 10.5, odM: 20, thicknessM: 2 },
  { threadId: 'm10x1', idM: 10.5, odM: 20, thicknessM: 2 },
  { threadId: 'm12', idM: 13, odM: 24, thicknessM: 2.5 },
  { threadId: 'm12x1.5', idM: 13, odM: 24, thicknessM: 2.5 },
  { threadId: 'm12x1.25', idM: 13, odM: 24, thicknessM: 2.5 },
  { threadId: 'm16', idM: 17, odM: 30, thicknessM: 3 },
  { threadId: 'm16x1.5', idM: 17, odM: 30, thicknessM: 3 },
  { threadId: 'm20', idM: 21, odM: 37, thicknessM: 3 },
  { threadId: 'm20x1.5', idM: 21, odM: 37, thicknessM: 3 },
]

export function isoWasher(threadId: string): { idM: number; odM: number; thicknessM: number } | undefined {
  return ISO_WASHERS.find((row) => row.threadId === threadId)
}

export type ElasticPair = { modulus: number; alpha: number; note: string }

/** Room-temperature modulus and linear CTE used in kb, km, and the thermal preload change. */
export function fastenerElastic(gradeId: string): ElasticPair {
  switch (gradeId) {
    case 'a286':
      return {
        modulus: 201e9,
        alpha: 16.4e-6,
        note: 'A286 modulus 201 GPa and CTE 16.4 µm/m·K are typical iron-base values. Confirm the specification.',
      }
    case 'ti-6al4v':
      return {
        modulus: 114e9,
        alpha: 8.6e-6,
        note: 'Ti-6Al-4V modulus 114 GPa and CTE 8.6 µm/m·K are typical, not an allowable.',
      }
    case 'a2-70':
    case 'a4-70':
    case 'a2-80':
    case 'a4-80':
      return {
        modulus: 193e9,
        alpha: 16e-6,
        note: 'Austenitic stainless modulus 193 GPa and CTE 16 µm/m·K.',
      }
    default:
      return {
        modulus: 207e9,
        alpha: 12e-6,
        note: 'Carbon and alloy steel modulus 207 GPa and CTE 12 µm/m·K, the usual Shigley bolt values.',
      }
  }
}

export function gradeById(id: string) {
  return GRADES.find((grade) => grade.id === id)
}

/**
 * ISO metric thread length used by Shigley: 2d+6 mm up to 125 mm, 2d+12 to 200 mm, 2d+25 above that.
 * Inch bolts use 2d + 1/4 in up to 6 in, then 2d + 1/2 in. That inch rule is a shop assumption.
 */
export function standardThreadLength(length: number, diameter: number, system: 'metric' | 'inch'): number {
  if (!(length > 0) || !(diameter > 0)) throw new Error('Bolt length and diameter must be positive.')
  if (system === 'metric') {
    const lengthMm = length * 1000
    const diameterMm = diameter * 1000
    const extra = lengthMm <= 125 ? 6 : lengthMm <= 200 ? 12 : 25
    return Math.min(length, (2 * diameterMm + extra) / 1000)
  }
  const lengthIn = length / 0.0254
  const diameterIn = diameter / 0.0254
  const extra = lengthIn <= 6 ? 0.25 : 0.5
  return Math.min(length, (2 * diameterIn + extra) * 0.0254)
}

/** How much of the grip is shank and how much is thread. */
export function gripSplit(grip: number, boltLength: number, threadLength: number): { shank: number; thread: number } {
  if (!(grip > 0)) throw new Error('Grip must be positive.')
  if (!(boltLength > 0)) throw new Error('Bolt length must be positive.')
  if (!(threadLength >= 0) || threadLength > boltLength + 1e-9) throw new Error('Thread length cannot exceed the bolt length.')
  const unthreaded = Math.max(0, boltLength - threadLength)
  const shank = Math.min(grip, unthreaded)
  return { shank, thread: grip - shank }
}
