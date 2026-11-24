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
