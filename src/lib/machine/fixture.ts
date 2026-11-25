import { requireFinite } from '@/lib/validate'

export function locatingCount(primary: number, secondary: number, tertiary: number): {
  deterministic: boolean
  constrained: number
  over: boolean
  under: boolean
  message: string
} {
  const p = requireFinite('Primary locators', primary, { min: 0, integer: true })
  const s = requireFinite('Secondary locators', secondary, { min: 0, integer: true })
  const t = requireFinite('Tertiary locators', tertiary, { min: 0, integer: true })
  // Hoffman, Jig and Fixture Design: 3-2-1. Primary takes 3 DOF, secondary 2, tertiary 1.
  const constrained = Math.min(p, 3) + Math.min(s, 2) + Math.min(t, 1)
  const over = p > 3 || s > 2 || t > 1 || p + s + t > 6
  const under = constrained < 6
  if (p === 3 && s === 2 && t === 1) {
    return { deterministic: true, constrained: 6, over: false, under: false, message: '3-2-1 removes the six rigid-body degrees of freedom once.' }
  }
  if (over && under) {
    return { deterministic: false, constrained, over, under, message: 'The count is over six in one plane and short in another. The nest both fights itself and leaves a free direction.' }
  }
  if (over) {
    return { deterministic: false, constrained, over, under, message: 'More locators than a 3-2-1 set. The nest is overconstrained unless the extras are compliant.' }
  }
  return { deterministic: false, constrained, over, under: true, message: `Only ${constrained} of 6 degrees of freedom are constrained. The part can still move.` }
}

export type PlanePoint = { x: number; y: number }

function triangleArea(a: PlanePoint, b: PlanePoint, c: PlanePoint): number {
  return Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2
}

function samePoint(a: PlanePoint, b: PlanePoint): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= 1e-9
}

function insideTriangle(p: PlanePoint, a: PlanePoint, b: PlanePoint, c: PlanePoint): boolean {
  const area = triangleArea(a, b, c)
  if (!(area > 0)) return false
  const u = triangleArea(p, b, c) / area
  const v = triangleArea(a, p, c) / area
  const w = triangleArea(a, b, p) / area
  return u >= -1e-9 && v >= -1e-9 && w >= -1e-9 && Math.abs(u + v + w - 1) < 1e-6
}

/**
 * Geometry of a 3-2-1 nest. Hoffman, Jig and Fixture Design: the three primary
 * points must form a triangle, the two secondary points must be separated, and
 * no two locators may sit on top of each other. The part center of gravity
 * should fall inside the primary triangle.
 */
export function locatorLayout(input: {
  primary: [PlanePoint, PlanePoint, PlanePoint]
  secondary: [PlanePoint, PlanePoint]
  centerOfGravity?: PlanePoint | null
  minimumArea: number
  minimumSpacing: number
}): { ok: boolean; area: number; secondarySpacing: number; issues: string[] } {
  const areaLimit = requireFinite('Minimum area', input.minimumArea, { min: 0 })
  const spacingLimit = requireFinite('Minimum spacing', input.minimumSpacing, { min: 0 })
  const [a, b, c] = input.primary
  const [s1, s2] = input.secondary
  const issues: string[] = []
  const points = [a, b, c, s1, s2]
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      if (samePoint(points[i], points[j])) issues.push('Two locators have the same coordinates.')
    }
  }
  const area = triangleArea(a, b, c)
  if (!(area > 1e-12)) issues.push('The three primary locators are collinear.')
  else if (area < areaLimit) issues.push('The primary triangle is smaller than the area you require.')
  const secondarySpacing = Math.hypot(s2.x - s1.x, s2.y - s1.y)
  if (secondarySpacing <= 1e-9) issues.push('The two secondary locators are coincident.')
  else if (secondarySpacing < spacingLimit) issues.push('The secondary locators are closer than the spacing you require.')
  if (input.centerOfGravity && area > 1e-12 && !insideTriangle(input.centerOfGravity, a, b, c)) {
    issues.push('The center of gravity is outside the primary triangle.')
  }
  return { ok: issues.length === 0, area, secondarySpacing, issues: [...new Set(issues)] }
}

/** Cantilever deflection PL³/3EI. A warning when the clamp bends the part more than the locating tolerance. */
export function clampDeflection(force: number, length: number, modulus: number, inertia: number): number {
  const f = requireFinite('Clamp force', force, { min: 0 })
  const l = requireFinite('Span', length)
  const e = requireFinite('Modulus', modulus)
  const i = requireFinite('Inertia', inertia)
  if (!(l > 0) || !(e > 0) || !(i > 0)) throw new Error('Span, modulus, and inertia must be positive.')
  return (f * l ** 3) / (3 * e * i)
}

/**
 * Small-clearance diamond-pin relation used in fixture design.
 * Maximum land width w = C · d / V.
 * C is the diametral clearance, d the pin diameter, V the center-distance mismatch to absorb.
 */
export function diamondLand(clearance: number, pinDiameter: number, mismatch: number): number {
  const c = requireFinite('Diametral clearance', clearance)
  const d = requireFinite('Pin diameter', pinDiameter)
  const v = requireFinite('Center mismatch', mismatch)
  if (!(c > 0) || !(d > 0) || !(v > 0)) throw new Error('Clearance, pin diameter, and mismatch must be positive.')
  return (c * d) / v
}

/** Ball in a 90° V. Two faces share the vertical load of one of three balls. */
export function veeNormal(weight: number): number {
  const w = requireFinite('Supported weight', weight)
  if (!(w > 0)) throw new Error('Weight must be positive.')
  return w / (3 * Math.SQRT2)
}

export function clampForce(processForce: number, friction: number, safetyFactor: number, mode: 'friction' | 'positive'): number {
  const force = requireFinite('Process force', processForce, { min: 0 })
  const factor = requireFinite('Safety factor', safetyFactor)
  if (!(factor > 0)) throw new Error('Safety factor must be positive.')
  if (mode === 'positive') return force * factor
  const mu = requireFinite('Friction', friction)
  if (!(mu > 0)) throw new Error('Friction must be positive for a friction clamp.')
  return (force * factor) / mu
}

export function hertzSphere(force: number, radius1: number, radius2: number | null, modulus1: number, poisson1: number, modulus2: number, poisson2: number): {
  radius: number
  contactRadius: number
  peakPressure: number
  approach: number
} {
  const f = requireFinite('Force', force)
  const r1 = requireFinite('Radius 1', radius1)
  const e1 = requireFinite('Modulus 1', modulus1)
  const e2 = requireFinite('Modulus 2', modulus2)
  const n1 = requireFinite('Poisson 1', poisson1)
  const n2 = requireFinite('Poisson 2', poisson2)
  if (!(f > 0) || !(r1 > 0) || !(e1 > 0) || !(e2 > 0)) throw new Error('Force, radius, and modulus must be positive.')
  const r2 = radius2 == null ? Number.POSITIVE_INFINITY : requireFinite('Radius 2', radius2)
  if (!(r2 > 0)) throw new Error('Radius 2 must be positive.')
  const radius = 1 / (1 / r1 + 1 / r2)
  const eStar = 1 / ((1 - n1 ** 2) / e1 + (1 - n2 ** 2) / e2)
  const contactRadius = (3 * f * radius / (4 * eStar)) ** (1 / 3)
  const peakPressure = (1.5 * f) / (Math.PI * contactRadius ** 2)
  const approach = (contactRadius ** 2) / radius
  return { radius, contactRadius, peakPressure, approach }
}

export const PLATE_ALPHA: { ratio: number; alpha: number; beta: number }[] = [
  { ratio: 1, alpha: 0.0444, beta: 0.2874 },
  { ratio: 1.2, alpha: 0.0616, beta: 0.3762 },
  { ratio: 1.4, alpha: 0.077, beta: 0.453 },
  { ratio: 1.6, alpha: 0.0906, beta: 0.5172 },
  { ratio: 1.8, alpha: 0.1017, beta: 0.5688 },
  { ratio: 2, alpha: 0.111, beta: 0.6102 },
  { ratio: 3, alpha: 0.1335, beta: 0.7134 },
  { ratio: 4, alpha: 0.14, beta: 0.741 },
  { ratio: 5, alpha: 0.1416, beta: 0.7476 },
  { ratio: 100, alpha: 0.1422, beta: 0.75 },
]

/** Simply supported rectangular plate, uniform pressure, ν = 0.3. b is the short side. */
export function simplySupportedPlate(pressure: number, shortSide: number, longSide: number, thickness: number, modulus: number): {
  deflection: number
  stress: number
  alpha: number
  beta: number
} {
  const p = requireFinite('Pressure', pressure, { min: 0 })
  const b = requireFinite('Short side', shortSide)
  const a = requireFinite('Long side', longSide)
  const t = requireFinite('Thickness', thickness)
  const e = requireFinite('Modulus', modulus)
  if (!(b > 0) || !(a >= b) || !(t > 0) || !(e > 0)) {
    throw new Error('Use a positive thickness and modulus, and a long side at least as long as the short side.')
  }
  const ratio = a / b
  const last = PLATE_ALPHA[PLATE_ALPHA.length - 1]
  let alpha = last.alpha
  let beta = last.beta
  if (ratio <= last.ratio) {
    for (let index = 0; index < PLATE_ALPHA.length - 1; index += 1) {
      const left = PLATE_ALPHA[index]
      const right = PLATE_ALPHA[index + 1]
      if (ratio >= left.ratio && ratio <= right.ratio) {
        const span = (ratio - left.ratio) / (right.ratio - left.ratio)
        alpha = left.alpha + span * (right.alpha - left.alpha)
        beta = left.beta + span * (right.beta - left.beta)
        break
      }
    }
  }
  return {
    alpha,
    beta,
    deflection: (alpha * p * b ** 4) / (e * t ** 3),
    stress: (beta * p * b ** 2) / t ** 2,
  }
}
