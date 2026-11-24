import { requireFinite } from '@/lib/validate'

export type ProcessMaterial = 'aluminum' | 'steel' | 'stainless' | 'polymer' | 'titanium'
export type ProcessGeometry = 'frame' | 'prismatic' | 'rotational' | 'sheet' | 'wear'
export type ProcessDuty = 'prototype' | 'tooling' | 'structural'

export type ProcessInput = {
  material: ProcessMaterial
  quantity: number
  toleranceMm: number
  geometry: ProcessGeometry
  duty: ProcessDuty
}

export type ProcessFit = 'good' | 'possible' | 'poor'

export type ProcessAdvice = {
  id: string
  name: string
  fit: ProcessFit
  cost: '$' | '$$' | '$$$' | '$$$$'
  lead: string
  why: string
  /** Higher is a better first choice. Fit, then rank. The same inputs always return the same scores. */
  score: number
}

type Score = ProcessAdvice & { rank: number }

const ORDER: Record<ProcessFit, number> = { good: 0, possible: 1, poor: 2 }

/** Rough shop guidance for a one-off or low-quantity tool. Not a quote and not a process capability study. */
export function adviseProcess(input: ProcessInput): ProcessAdvice[] {
  const quantity = requireFinite('Quantity', input.quantity, { min: 1, integer: true })
  const tolerance = requireFinite('Tolerance', input.toleranceMm, { min: 0 })
  const tight = tolerance > 0 && tolerance < 0.1
  const loose = tolerance === 0 || tolerance >= 0.5
  const many = quantity >= 8
  const scores: Score[] = []

  const push = (advice: Omit<ProcessAdvice, 'score'>, rank: number) => scores.push({ ...advice, score: 0, rank })

  push(
    {
      id: 'extrusion',
      name: 'Aluminum extrusion frame',
      fit: input.geometry === 'frame' && input.material === 'aluminum' ? 'good' : input.geometry === 'frame' ? 'possible' : 'poor',
      cost: '$',
      lead: many ? '1–2 weeks with a cut list' : 'A few days if the profile is on the shelf',
      why: 'Fast for guards, tables, and machine frames. Slot access beats a weldment until the tolerance or the stiffness says otherwise.',
    },
    input.geometry === 'frame' && input.material === 'aluminum' ? 0 : 4,
  )

  push(
    {
      id: 'machine',
      name: 'Machine from plate or billet',
      fit: input.geometry === 'prismatic' || tight ? 'good' : 'possible',
      cost: input.material === 'titanium' ? '$$$$' : tight ? '$$$' : '$$',
      lead: input.material === 'titanium' ? 'Several weeks' : '1–2 weeks in a small shop',
      why: 'The default for a nest, a bracket, or anything that has to land inside a tenth. Cost follows setup, not the chip.',
    },
    input.geometry === 'prismatic' || tight ? 1 : 3,
  )

  push(
    {
      id: 'turn',
      name: 'Turned shaft or pin',
      fit: input.geometry === 'rotational' ? 'good' : 'poor',
      cost: '$$',
      lead: 'Days to a week',
      why: 'Pins, shafts, and rollers. A mill is the wrong first machine once the part is a body of revolution.',
    },
    input.geometry === 'rotational' ? 0 : 6,
  )

  push(
    {
      id: 'weld',
      name: 'Cut and weld',
      fit:
        input.material === 'polymer' || input.material === 'titanium'
          ? 'poor'
          : input.geometry === 'frame' && input.material !== 'aluminum'
            ? 'good'
            : 'possible',
      cost: '$$',
      lead: '1–3 weeks including straighten and machine datums',
      why: 'Steel and stainless frames. Plan a machined datum after weld. Aluminum extrusion usually wins on a light frame.',
    },
    input.geometry === 'frame' && (input.material === 'steel' || input.material === 'stainless') ? 0 : 5,
  )

  push(
    {
      id: 'sheet',
      name: 'Sheet: laser or waterjet, then form',
      fit: input.geometry === 'sheet' ? (many ? 'good' : 'possible') : 'poor',
      cost: many ? '$$' : '$',
      lead: many ? '2–3 weeks with tooling' : 'A few days for a flat pattern',
      why: 'Covers, pans, and hoppers. A one-off can stay flat and bent on a brake. A run wants a formed blank, not a hogged plate.',
    },
    input.geometry === 'sheet' ? 0 : 6,
  )

  push(
    {
      id: 'polymer',
      name: 'Machined polymer',
      fit: input.material === 'polymer' || input.geometry === 'wear' ? 'good' : 'poor',
      cost: input.material === 'polymer' && input.geometry === 'wear' ? '$$' : '$',
      lead: 'Days. PEEK and filled grades take longer to buy than to cut.',
      why: 'Nests, wear strips, and rollers. Use a short-term yield and expect creep if the load stays on.',
    },
    input.material === 'polymer' || input.geometry === 'wear' ? 0 : 6,
  )

  push(
    {
      id: 'print',
      name: 'Printed prototype',
      fit: tight || input.duty === 'structural' ? 'poor' : input.duty === 'prototype' && loose ? 'good' : 'possible',
      cost: '$',
      lead: 'Hours to a couple of days',
      why: 'Fit, reach, and cable path. Not a structural member and not a precision nest. Print the question, then cut the answer.',
    },
    input.duty === 'prototype' && loose ? 1 : 7,
  )

  return scores
    .sort((a, b) => ORDER[a.fit] - ORDER[b.fit] || a.rank - b.rank)
    .map((score) => ({
      id: score.id,
      name: score.name,
      fit: score.fit,
      cost: score.cost,
      lead: score.lead,
      why: score.why,
      score: (score.fit === 'good' ? 100 : score.fit === 'possible' ? 60 : 20) - score.rank,
    }))
}

/**
 * Screening shop rates and commercial capability.
 * Cost is a setup plus a per-part rate for a small fixture shop, in the currency you are thinking in. It is not a quote.
 * Tolerance is the typical bilateral band, millimetres. Finish is Ra, micrometres.
 * Capability: Kalpakjian and Schmid, Manufacturing Engineering and Technology, process-capability and surface-finish discussion.
 * The finish numbers are the same bands as the finish page in this notebook.
 */
export type ProcessRate = {
  id: string
  setup: number
  each: number
  /** Tightest typical bilateral tolerance, mm. */
  toleranceTightMm: number
  /** Loosest typical bilateral tolerance, mm. */
  toleranceLooseMm: number
  finishFineUm: number
  finishCoarseUm: number
  capability: string
}

export const PROCESS_RATES: ProcessRate[] = [
  { id: 'extrusion', setup: 25, each: 12, toleranceTightMm: 0.5, toleranceLooseMm: 1, finishFineUm: 6.3, finishCoarseUm: 12.5, capability: 'Saw or cut-to-length extrusion. Length is about ±0.5 to ±1 mm. The cut face is a saw finish, about 6–12 µm Ra.' },
  { id: 'machine', setup: 180, each: 45, toleranceTightMm: 0.02, toleranceLooseMm: 0.13, finishFineUm: 1.6, finishCoarseUm: 6.3, capability: 'Milling. A careful setup holds about ±0.02 mm. Ordinary shop work is closer to ±0.05–0.13 mm. Finish is about 1.6–6.3 µm Ra.' },
  { id: 'turn', setup: 90, each: 28, toleranceTightMm: 0.013, toleranceLooseMm: 0.05, finishFineUm: 0.8, finishCoarseUm: 3.2, capability: 'Turning. Fine turning is about ±0.013 mm and 0.8 µm Ra. Ordinary turning is about ±0.05 mm and up to 3.2 µm Ra.' },
  { id: 'weld', setup: 220, each: 70, toleranceTightMm: 0.5, toleranceLooseMm: 1.5, finishFineUm: 12, finishCoarseUm: 25, capability: 'As-welded steel. Expect about ±0.5 to ±1.5 mm until a datum is machined. The surface is a cut or weld finish, about 12–25 µm Ra.' },
  { id: 'sheet', setup: 120, each: 18, toleranceTightMm: 0.1, toleranceLooseMm: 0.25, finishFineUm: 3.2, finishCoarseUm: 12.5, capability: 'Laser or waterjet flat pattern. Hole and profile location is about ±0.1 to ±0.25 mm. The edge is not a machined finish.' },
  { id: 'polymer', setup: 70, each: 22, toleranceTightMm: 0.05, toleranceLooseMm: 0.15, finishFineUm: 1.6, finishCoarseUm: 6.3, capability: 'Machined polymer. About ±0.05 to ±0.15 mm. Finish is in the milling band, and the part creeps under a lasting load.' },
  { id: 'print', setup: 15, each: 12, toleranceTightMm: 0.2, toleranceLooseMm: 0.5, finishFineUm: 6.3, finishCoarseUm: 25, capability: 'Fused-filament print. About ±0.2 to ±0.5 mm. The surface is coarse, often 6–25 µm Ra or worse along the layers.' },
]

const PROCESS_ALIASES: Record<string, string> = {
  extrusion: 'extrusion',
  frame: 'extrusion',
  cut: 'extrusion',
  machine: 'machine',
  mill: 'machine',
  milling: 'machine',
  'cnc mill': 'machine',
  turn: 'turn',
  lathe: 'turn',
  turning: 'turn',
  weld: 'weld',
  weldment: 'weld',
  sheet: 'sheet',
  laser: 'sheet',
  waterjet: 'sheet',
  polymer: 'polymer',
  print: 'print',
  '3d print': 'print',
  fdm: 'print',
}

export function processRate(id: string): ProcessRate | undefined {
  return PROCESS_RATES.find((rate) => rate.id === id)
}

export function processIdFromLabel(label: string): string | null {
  const key = label.trim().toLowerCase()
  if (!key) return null
  if (PROCESS_ALIASES[key]) return PROCESS_ALIASES[key]
  const hit = PROCESS_RATES.find((rate) => key.includes(rate.id))
  return hit?.id ?? null
}

/** Setup plus per-part, spread across the quantity. Unit cost falls as the lot grows. */
export function processEstimate(id: string, quantity: number): {
  rate: ProcessRate
  setup: number
  each: number
  total: number
  unit: number
} {
  const rate = processRate(id)
  if (!rate) throw new Error('That process has no screening cost.')
  const count = requireFinite('Quantity', quantity, { min: 1 })
  const total = rate.setup + count * rate.each
  return { rate, setup: rate.setup, each: rate.each, total, unit: total / count }
}

/** Compare the screening make cost, per part, with a buy price per part. */
export function makeFromProcess(id: string, quantity: number, buyUnit: number): {
  make: number
  buy: number
  cheaper: 'make' | 'buy' | 'tie'
  total: number
} {
  const estimate = processEstimate(id, quantity)
  const buy = requireFinite('Buy price', buyUnit, { min: 0 })
  const cheaper = Math.abs(estimate.unit - buy) < 1e-9 ? 'tie' : estimate.unit < buy ? 'make' : 'buy'
  return { make: estimate.unit, buy, cheaper, total: estimate.total }
}
