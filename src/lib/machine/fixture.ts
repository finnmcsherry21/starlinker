import { requireFinite } from '@/lib/validate'

export function locatingCount(primary: number, secondary: number, tertiary: number): {
  deterministic: boolean
  message: string
} {
  const p = requireFinite('Primary locators', primary, { min: 0, integer: true })
  const s = requireFinite('Secondary locators', secondary, { min: 0, integer: true })
  const t = requireFinite('Tertiary locators', tertiary, { min: 0, integer: true })
  if (p === 3 && s === 2 && t === 1) {
    return { deterministic: true, message: '3-2-1 removes the six rigid-body degrees of freedom once.' }
  }
  if (p + s + t > 6) {
    return { deterministic: false, message: 'More than six locators. The nest is overconstrained unless the extras are compliant.' }
  }
  return { deterministic: false, message: 'Fewer than a 3-2-1 set. The part can still move in at least one direction.' }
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
