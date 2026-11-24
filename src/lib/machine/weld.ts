import { requireFinite } from '@/lib/validate'

function positive(name: string, value: number) {
  const next = requireFinite(name, value)
  if (!(next > 0)) throw new Error(`${name} must be positive.`)
  return next
}

/** Equal-leg fillet. Throat is 0.707 times the leg. */
export function filletThroat(leg: number): number {
  return 0.707 * positive('Weld leg', leg)
}

/** Triangular fillet cross-section, times length, times the number of welds. */
export function filletVolume(leg: number, length: number, count = 1): number {
  const welds = requireFinite('Weld count', count, { min: 1, integer: true })
  return welds * (positive('Weld leg', leg) ** 2 / 2) * positive('Weld length', length)
}

export function filletShear(force: number, leg: number, length: number): { throat: number; shear: number } {
  const throat = filletThroat(leg)
  const span = positive('Weld length', length)
  const load = requireFinite('Force', force, { min: 0 })
  return { throat, shear: load / (throat * span) }
}

/**
 * Two equal vertical welds of length `length`, spaced `spacing` apart, treated as lines.
 * The load is vertical and offset `eccentricity` to the side of the centroid.
 * Shear is the resultant line force divided by the throat.
 */
export function bracketWeld(input: {
  force: number
  eccentricity: number
  length: number
  spacing: number
  leg: number
}): { primary: number; secondary: number; shear: number; throat: number } {
  const force = positive('Force', input.force)
  const eccentricity = requireFinite('Eccentricity', input.eccentricity, { min: 0 })
  const length = positive('Weld length', input.length)
  const spacing = positive('Weld spacing', input.spacing)
  const throat = filletThroat(input.leg)
  const primaryLine = force / (2 * length)
  const moment = force * eccentricity
  const polar = 2 * (length ** 3 / 12) + 2 * length * (spacing / 2) ** 2
  const corner = Math.hypot(spacing / 2, length / 2)
  const secondaryLine = moment === 0 ? 0 : (moment * corner) / polar
  const shear = Math.hypot(primaryLine, secondaryLine) / throat
  return { primary: primaryLine / throat, secondary: secondaryLine / throat, shear, throat }
}

/** Average shear in a lap joint. Peel is not included. */
export function adhesiveShear(force: number, width: number, overlap: number): number {
  const load = requireFinite('Force', force, { min: 0 })
  const w = positive('Width', width)
  const o = positive('Overlap', overlap)
  return load / (w * o)
}
