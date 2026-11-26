/**
 * Torque-preload T = K F d (Shigley).
 * Tensile stress area: metric As = π/4 (d − 0.9382 p)²,
 * inch As = π/4 (d − 0.9743 / n)².
 * Thread shear area is the first-order half-cylinder 0.5 π d Le.
 * Ultimate shear is taken as 0.5 Sut so that about 0.7–1.0 d of equal-strength
 * engagement develops the bolt, which is the usual steel-nut rule of thumb.
 */

export type ThreadSize = {
  id: string
  system: 'metric' | 'inch'
  label: string
  nominal: number
  pitch: number
  unit: 'mm' | 'in'
}

export type BoltGrade = {
  id: string
  system: 'metric' | 'inch' | 'both'
  label: string
  note: string
  proof: (nominalMeters: number) => number
  yield: (nominalMeters: number) => number
  ultimate: (nominalMeters: number) => number
}

const MPa = 1e6
const KSI = 6.894757293168361e6

export const NUT_FACTORS = [
  { id: 'dry', label: 'As-received dry', k: 0.2, note: 'Shigley typical dry steel, the high end of 0.15–0.20.' },
  { id: 'zinc', label: 'Zinc plated, dry', k: 0.18, note: 'A shop starting point. Measure K if the joint is critical.' },
  { id: 'oil', label: 'Light oil', k: 0.15, note: 'Shigley lubricated end of the usual band.' },
  { id: 'wax', label: 'Wax or anti-seize', k: 0.12, note: 'Can land anywhere from about 0.10 to 0.16. Do not trust it blind.' },
] as const

export const THREADS: ThreadSize[] = [
  { id: 'm3', system: 'metric', label: 'M3 × 0.5', nominal: 3, pitch: 0.5, unit: 'mm' },
  { id: 'm4', system: 'metric', label: 'M4 × 0.7', nominal: 4, pitch: 0.7, unit: 'mm' },
  { id: 'm5', system: 'metric', label: 'M5 × 0.8', nominal: 5, pitch: 0.8, unit: 'mm' },
  { id: 'm6', system: 'metric', label: 'M6 × 1', nominal: 6, pitch: 1, unit: 'mm' },
  { id: 'm8', system: 'metric', label: 'M8 × 1.25', nominal: 8, pitch: 1.25, unit: 'mm' },
  { id: 'm10', system: 'metric', label: 'M10 × 1.5', nominal: 10, pitch: 1.5, unit: 'mm' },
  { id: 'm12', system: 'metric', label: 'M12 × 1.75', nominal: 12, pitch: 1.75, unit: 'mm' },
  { id: 'm14', system: 'metric', label: 'M14 × 2', nominal: 14, pitch: 2, unit: 'mm' },
  { id: 'm16', system: 'metric', label: 'M16 × 2', nominal: 16, pitch: 2, unit: 'mm' },
  { id: 'm20', system: 'metric', label: 'M20 × 2.5', nominal: 20, pitch: 2.5, unit: 'mm' },
  { id: 'm24', system: 'metric', label: 'M24 × 3', nominal: 24, pitch: 3, unit: 'mm' },
  { id: '8-32', system: 'inch', label: '#8-32 UNC', nominal: 0.164, pitch: 32, unit: 'in' },
  { id: '10-24', system: 'inch', label: '#10-24 UNC', nominal: 0.19, pitch: 24, unit: 'in' },
  { id: '1/4-20', system: 'inch', label: '1/4-20 UNC', nominal: 0.25, pitch: 20, unit: 'in' },
  { id: '5/16-18', system: 'inch', label: '5/16-18 UNC', nominal: 0.3125, pitch: 18, unit: 'in' },
  { id: '3/8-16', system: 'inch', label: '3/8-16 UNC', nominal: 0.375, pitch: 16, unit: 'in' },
  { id: '1/2-13', system: 'inch', label: '1/2-13 UNC', nominal: 0.5, pitch: 13, unit: 'in' },
  { id: '5/8-11', system: 'inch', label: '5/8-11 UNC', nominal: 0.625, pitch: 11, unit: 'in' },
  { id: '3/4-10', system: 'inch', label: '3/4-10 UNC', nominal: 0.75, pitch: 10, unit: 'in' },
]

export function tensileStressArea(thread: ThreadSize): number {
  if (thread.system === 'metric') {
    const minor = thread.nominal - 0.9382 * thread.pitch
    return (Math.PI / 4) * minor * minor * 1e-6
  }
  const minor = thread.nominal - 0.9743 / thread.pitch
  return (Math.PI / 4) * minor * minor * INCH_SQUARE
}

const INCH_SQUARE = 0.0254 ** 2

export function nominalMeters(thread: ThreadSize): number {
  return thread.unit === 'mm' ? thread.nominal / 1000 : thread.nominal * 0.0254
}

export const GRADES: BoltGrade[] = [
  {
    id: '8.8',
    system: 'metric',
    label: 'ISO 8.8',
    note: 'ISO 898-1. Proof steps from 580 to 600 MPa above 16 mm.',
    proof: (d) => (d <= 0.016 ? 580 : 600) * MPa,
    yield: (d) => (d <= 0.016 ? 640 : 660) * MPa,
    ultimate: (d) => (d <= 0.016 ? 800 : 830) * MPa,
  },
  {
    id: '10.9',
    system: 'metric',
    label: 'ISO 10.9',
    note: 'ISO 898-1. Proof 830 MPa, yield 940 MPa, tensile 1040 MPa.',
    proof: () => 830 * MPa,
    yield: () => 940 * MPa,
    ultimate: () => 1040 * MPa,
  },
  {
    id: '12.9',
    system: 'metric',
    label: 'ISO 12.9',
    note: 'ISO 898-1. Proof 970 MPa, yield 1100 MPa, tensile 1220 MPa.',
    proof: () => 970 * MPa,
    yield: () => 1100 * MPa,
    ultimate: () => 1220 * MPa,
  },
  {
    id: 'a2-70',
    system: 'metric',
    label: 'A2-70 stainless',
    note: 'ISO 3506. The class number is Sut/10. 450 MPa yield is used in place of a carbon-steel proof stress.',
    proof: () => 450 * MPa,
    yield: () => 450 * MPa,
    ultimate: () => 700 * MPa,
  },
  {
    id: 'a4-70',
    system: 'metric',
    label: 'A4-70 stainless',
    note: 'ISO 3506 A4, same class strengths as A2-70. Confirm the lot. Proof here is the 0.2% yield, not a steel proof stress.',
    proof: () => 450 * MPa,
    yield: () => 450 * MPa,
    ultimate: () => 700 * MPa,
  },
  {
    id: 'a2-80',
    system: 'metric',
    label: 'A2-80 stainless',
    note: 'ISO 3506 class 80. Tensile 800 MPa, 0.2% yield 600 MPa. Proof here is that yield.',
    proof: () => 600 * MPa,
    yield: () => 600 * MPa,
    ultimate: () => 800 * MPa,
  },
  {
    id: 'a4-80',
    system: 'metric',
    label: 'A4-80 stainless',
    note: 'ISO 3506 A4 class 80. Same strengths as A2-80. Confirm the lot.',
    proof: () => 600 * MPa,
    yield: () => 600 * MPa,
    ultimate: () => 800 * MPa,
  },
  {
    id: 'a286',
    system: 'both',
    label: 'A286',
    note: 'Typical aged A286 fastener minimums, about 95 ksi yield and 140 ksi tensile (AMS 5731 / AMS 5737 class). There is no ISO proof stress; yield is used. Confirm the specification.',
    proof: () => 95 * KSI,
    yield: () => 95 * KSI,
    ultimate: () => 140 * KSI,
  },
  {
    id: 'ti-6al4v',
    system: 'both',
    label: 'Ti-6Al-4V',
    note: 'Typical STA fastener properties, not an MMPDS allowable. About 1030 MPa yield and 1100 MPa tensile. Confirm the specification.',
    proof: () => 1030 * MPa,
    yield: () => 1030 * MPa,
    ultimate: () => 1100 * MPa,
  },
  {
    id: 'sae-5',
    system: 'inch',
    label: 'SAE Grade 5',
    note: 'SAE J429. Proof 85 ksi through 1 inch, 74 ksi from 1 to 1-1/2 inch.',
    proof: (d) => (d <= 0.0254 ? 85 : 74) * KSI,
    yield: (d) => (d <= 0.0254 ? 92 : 81) * KSI,
    ultimate: (d) => (d <= 0.0254 ? 120 : 105) * KSI,
  },
  {
    id: 'sae-8',
    system: 'inch',
    label: 'SAE Grade 8',
    note: 'SAE J429 through 1-1/2 inch. Proof 120 ksi, yield 130 ksi, tensile 150 ksi.',
    proof: () => 120 * KSI,
    yield: () => 130 * KSI,
    ultimate: () => 150 * KSI,
  },
]

export function preloadFromTorque(torque: number, nutFactor: number, diameter: number): number {
  if (!(nutFactor > 0) || !(diameter > 0)) throw new Error('K and diameter must be positive.')
  return torque / (nutFactor * diameter)
}

export function torqueFromPreload(preload: number, nutFactor: number, diameter: number): number {
  if (!(nutFactor > 0) || !(diameter > 0)) throw new Error('K and diameter must be positive.')
  return nutFactor * preload * diameter
}

/** T = K F d, solved for the nut factor. */
export function nutFactorFromTorque(torque: number, preload: number, diameter: number): number {
  if (!(preload > 0) || !(diameter > 0)) throw new Error('Preload and diameter must be positive.')
  return torque / (preload * diameter)
}

/** T = K F d, solved for the nominal diameter. */
export function diameterFromTorque(torque: number, nutFactor: number, preload: number): number {
  if (!(nutFactor > 0) || !(preload > 0)) throw new Error('K and preload must be positive.')
  return torque / (nutFactor * preload)
}

export type StripResult = {
  shearArea: number
  yieldCapacity: number
  ultimateCapacity: number
  lengthToDevelopBolt: number
  yieldFactor: number
  ultimateFactor: number
}

export function threadEngagement(input: {
  diameter: number
  length: number
  tensileArea: number
  boltUltimate: number
  memberYield: number
  memberUltimate: number
  preload: number
}): StripResult {
  if (!(input.diameter > 0) || !(input.length > 0)) throw new Error('Diameter and engagement must be positive.')
  if (!(input.memberYield > 0) || !(input.memberUltimate > 0) || !(input.boltUltimate > 0)) {
    throw new Error('Bolt and member strengths must be positive.')
  }
  const shearArea = 0.5 * Math.PI * input.diameter * input.length
  const yieldCapacity = shearArea * 0.577 * input.memberYield
  const ultimateCapacity = shearArea * 0.5 * input.memberUltimate
  const lengthToDevelopBolt =
    (4 * input.tensileArea * input.boltUltimate) / (Math.PI * input.diameter * input.memberUltimate)
  const yieldFactor = input.preload === 0 ? Number.POSITIVE_INFINITY : yieldCapacity / input.preload
  const ultimateFactor = input.preload === 0 ? Number.POSITIVE_INFINITY : ultimateCapacity / input.preload
  return { shearArea, yieldCapacity, ultimateCapacity, lengthToDevelopBolt, yieldFactor, ultimateFactor }
}
