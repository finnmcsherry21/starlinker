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

/** Leg that puts a single fillet at a chosen shear stress. Throat is 0.707 times the leg. */
export function filletLegForShear(force: number, length: number, shear: number): number {
  const span = positive('Weld length', length)
  const tau = positive('Shear stress', shear)
  const load = requireFinite('Force', force, { min: 0 })
  return load / (0.707 * tau * span)
}

export function filletForceForShear(leg: number, length: number, shear: number): number {
  return filletShear(1, leg, length).shear === 0 ? 0 : shear * filletThroat(leg) * positive('Weld length', length)
}

/**
 * Parallel fillet welds in direct shear.
 * Shigley problem 9-1: F = 0.707 h l τ_allow. Two 50 mm welds, h = 5 mm, 140 MPa → 49.5 kN.
 */
export function filletCapacity(leg: number, length: number, allowable: number, count = 1): number {
  const throat = filletThroat(leg)
  const span = positive('Weld length', length)
  const tau = positive('Allowable shear', allowable)
  const welds = requireFinite('Weld count', count, { min: 1, integer: true })
  return welds * throat * span * tau
}

/** Full-penetration groove. The throat is the plate thickness. */
export function grooveStress(force: number, thickness: number, length: number): { throat: number; stress: number } {
  const throat = positive('Plate thickness', thickness)
  const span = positive('Weld length', length)
  const load = requireFinite('Force', force, { min: 0 })
  return { throat, stress: load / (throat * span) }
}

/**
 * Allowable throat shear. Shigley Table 9-4 / 9-6 and AISC: 0.30 times the electrode classification strength.
 * E70 is 70 ksi, so the allowable is 21 ksi.
 */
export function electrodeAllowable(classKsi: number): number {
  const strength = positive('Electrode class', classKsi)
  return 0.3 * strength
}

/**
 * Fillet fatigue in shear. Shigley Table 9-5 uses Kfs = 2.7 for a transverse fillet.
 * The allowable alternating shear is Se / Kfs.
 */
export function weldFatigueShear(endurance: number, kfs = 2.7): number {
  const se = positive('Endurance', endurance)
  const factor = positive('Fatigue factor', kfs)
  return se / factor
}

export type WeldSegment = { x1: number; y1: number; x2: number; y2: number }

/**
 * Weld group treated as lines, Shigley Tables 9-1 and 9-2.
 * Unit area is the total length. Iu and Ju are about the centroid.
 * A straight segment of length L at angle θ has I_own = L (Δy)²/12 about the horizontal through its center.
 */
export function lineGroup(segments: WeldSegment[]): { area: number; cx: number; cy: number; ix: number; iy: number; polar: number } {
  if (segments.length < 1) throw new Error('Add at least one weld line.')
  const parts = segments.map((segment) => {
    const dx = segment.x2 - segment.x1
    const dy = segment.y2 - segment.y1
    const length = Math.hypot(dx, dy)
    if (!(length > 0)) throw new Error('A weld line needs a length.')
    return { length, mx: (segment.x1 + segment.x2) / 2, my: (segment.y1 + segment.y2) / 2, dx, dy }
  })
  const area = parts.reduce((sum, part) => sum + part.length, 0)
  const cx = parts.reduce((sum, part) => sum + part.length * part.mx, 0) / area
  const cy = parts.reduce((sum, part) => sum + part.length * part.my, 0) / area
  let ix = 0
  let iy = 0
  for (const part of parts) {
    ix += (part.length * part.dy * part.dy) / 12 + part.length * (part.my - cy) ** 2
    iy += (part.length * part.dx * part.dx) / 12 + part.length * (part.mx - cx) ** 2
  }
  return { area, cx, cy, ix, iy, polar: ix + iy }
}

/** Channel: a back of length `opening` and two legs of length `depth`. */
export function channelLineProperties(opening: number, depth: number): { area: number; centroid: number; polar: number } {
  const b = positive('Opening', opening)
  const d = positive('Depth', depth)
  const group = lineGroup([
    { x1: 0, y1: 0, x2: b, y2: 0 },
    { x1: 0, y1: 0, x2: 0, y2: d },
    { x1: b, y1: 0, x2: b, y2: d },
  ])
  return { area: group.area, centroid: group.cy, polar: group.polar }
}

/** Average shear in a lap joint. Peel is not included. */
export function adhesiveShear(force: number, width: number, overlap: number): number {
  const load = requireFinite('Force', force, { min: 0 })
  const w = positive('Width', width)
  const o = positive('Overlap', overlap)
  return load / (w * o)
}
