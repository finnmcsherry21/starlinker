import { requireFinite } from '@/lib/validate'

/**
 * ASME Y14.5 floating-fastener rule: the position tolerance on each clearance hole is T = H − F.
 * Fixed fastener, equal split: T = (H − F)/2.
 * Fixed fastener, unequal split: T1 + T2 = H − F, which is the same total as two equal halves.
 * H is the hole at MMC (smallest hole). F is the fastener at MMC (largest fastener).
 * Krulikowski, Fundamentals of Geometric Dimensioning and Tolerancing; ASME Y14.5 fastener formulas.
 */
export function floatingFastenerTolerance(holeMmc: number, fastenerMmc: number): number {
  const hole = requireFinite('Hole at MMC', holeMmc)
  const fastener = requireFinite('Fastener at MMC', fastenerMmc)
  if (!(hole > fastener)) throw new Error('The hole at MMC must be larger than the fastener at MMC.')
  return hole - fastener
}

export function fixedFastenerTolerance(holeMmc: number, fastenerMmc: number): number {
  return floatingFastenerTolerance(holeMmc, fastenerMmc) / 2
}

export function positionWithBonus(stated: number, bonus: number): number {
  const tolerance = requireFinite('Stated position', stated, { min: 0 })
  const extra = requireFinite('Bonus', bonus, { min: 0 })
  return tolerance + extra
}

export const FCF_SYMBOLS = [
  { id: 'straightness', symbol: '—', name: 'Straightness' },
  { id: 'flatness', symbol: '▱', name: 'Flatness' },
  { id: 'circularity', symbol: '○', name: 'Circularity' },
  { id: 'cylindricity', symbol: '⌭', name: 'Cylindricity' },
  { id: 'profile-line', symbol: '⌒', name: 'Profile of a line' },
  { id: 'profile-surface', symbol: '⌓', name: 'Profile of a surface' },
  { id: 'perpendicularity', symbol: '⊥', name: 'Perpendicularity' },
  { id: 'angularity', symbol: '∠', name: 'Angularity' },
  { id: 'parallelism', symbol: '∥', name: 'Parallelism' },
  { id: 'position', symbol: '⌖', name: 'Position' },
  { id: 'concentricity', symbol: '◎', name: 'Concentricity' },
  { id: 'symmetry', symbol: '⌯', name: 'Symmetry' },
  { id: 'runout', symbol: '↗', name: 'Circular runout' },
  { id: 'total-runout', symbol: '↗↗', name: 'Total runout' },
] as const

export type MaterialModifier = 'RFS' | 'MMC' | 'LMC'

const MODIFIER: Record<MaterialModifier, string> = { RFS: '', MMC: 'Ⓜ', LMC: 'Ⓛ' }

/**
 * One feature control frame in ASME Y14.5 order: characteristic, tolerance (optional diameter zone
 * and material condition), then up to three datum references. This draws the frame. It is not the text of the standard.
 */
export type FrameCompartments = {
  /** Characteristic, tolerance zone, then datums in precedence: primary, secondary, tertiary. */
  cells: string[]
  frame: string
  note: string
}

const FRAME_NOTE =
  'Documentation helper, not the text of ASME Y14.5-2018. Compartment order is the characteristic symbol, then the tolerance zone, then datum references in precedence. RFS is the omitted modifier. Locating dimensions are basic.'

export function featureControlFrame(input: {
  characteristic: string
  tolerance: number
  diameterZone: boolean
  toleranceModifier: MaterialModifier
  datums: { letter: string; modifier: MaterialModifier }[]
}): string {
  return frameCompartments(input).frame
}

/** ASME Y14.5 compartment order. The note says this drawing is a helper. */
export function frameCompartments(input: {
  characteristic: string
  tolerance: number
  diameterZone: boolean
  toleranceModifier: MaterialModifier
  datums: { letter: string; modifier: MaterialModifier }[]
}): FrameCompartments {
  const symbol = FCF_SYMBOLS.find((entry) => entry.id === input.characteristic)
  if (!symbol) throw new Error('Pick a characteristic.')
  if (input.datums.length > 3) throw new Error('A frame has at most three datum references.')
  const tolerance = requireFinite('Tolerance', input.tolerance, { min: 0 })
  const zone = `${input.diameterZone ? '⌀ ' : ''}${trimNumber(tolerance)}${MODIFIER[input.toleranceModifier]}`
  const datums = input.datums.map((datum) => {
    const letter = datum.letter.trim().toUpperCase()
    if (!/^[A-Z]$/.test(letter)) throw new Error('A datum reference is a single letter.')
    return `${letter}${MODIFIER[datum.modifier]}`
  })
  const cells = [symbol.symbol, zone, ...datums]
  return { cells, frame: cells.join(' | '), note: FRAME_NOTE }
}

function trimNumber(value: number): string {
  return String(Number(value.toPrecision(6)))
}

/** Boxed basic dimension. The box marks a theoretically exact value. */
export function basicDimension(label: string): string {
  const text = label.trim()
  if (!text) throw new Error('A basic dimension needs a value.')
  return `[${text}]`
}

/** Bonus tolerance when a feature of size departs from MMC. Hole MMC is the smallest hole. */
export function positionBonus(feature: 'hole' | 'pin', mmc: number, actual: number): number {
  const limit = requireFinite('MMC size', mmc)
  const made = requireFinite('Actual size', actual)
  const bonus = feature === 'hole' ? made - limit : limit - made
  if (bonus < -1e-12) throw new Error('The actual size is past MMC, so there is no bonus.')
  return Math.max(0, bonus)
}
