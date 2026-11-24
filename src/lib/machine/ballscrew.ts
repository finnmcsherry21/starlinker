import { lifeHours, ratingLifeMillion } from '@/lib/machine/bearing'
import { requireFinite } from '@/lib/validate'

export type ScrewEnds = 'fixed-free' | 'supported-supported' | 'fixed-supported' | 'fixed-fixed'

/**
 * THK permissible-speed factors λ2. The catalog equation already includes the 0.8 factor.
 * Do not multiply the result by 0.8 again.
 * N1 = λ2 · d / L² · 10^7, with d and L in millimetres and N1 in rpm.
 */
export const SCREW_LAMBDA: Record<ScrewEnds, number> = {
  'fixed-free': 3.4,
  'supported-supported': 9.7,
  'fixed-supported': 15.1,
  'fixed-fixed': 21.9,
}

/** Euler end-fixity K for the same four mountings. */
export const SCREW_EULER_K: Record<ScrewEnds, number> = {
  'fixed-free': 2,
  'supported-supported': 1,
  'fixed-supported': 0.7,
  'fixed-fixed': 0.5,
}

function positive(name: string, value: number) {
  const next = requireFinite(name, value)
  if (!(next > 0)) throw new Error(`${name} must be positive.`)
  return next
}

export function screwCriticalRpm(rootDiameterM: number, spanM: number, ends: ScrewEnds): {
  permissibleRpm: number
  resonanceRpm: number
} {
  const dMm = positive('Root diameter', rootDiameterM) * 1000
  const lMm = positive('Span', spanM) * 1000
  const permissibleRpm = (SCREW_LAMBDA[ends] * dMm * 1e7) / lMm ** 2
  return { permissibleRpm, resonanceRpm: permissibleRpm / 0.8 }
}

export function screwDnRpm(rootOrBallDiameterM: number, dn: number): number {
  const dMm = positive('Diameter', rootOrBallDiameterM) * 1000
  const limit = positive('DN', dn)
  return limit / dMm
}

export function screwMaxSpan(rootDiameterM: number, requiredRpm: number, ends: ScrewEnds): number {
  const dMm = positive('Root diameter', rootDiameterM) * 1000
  const rpm = positive('Required speed', requiredRpm)
  const lMm = Math.sqrt((SCREW_LAMBDA[ends] * dMm * 1e7) / rpm)
  return lMm / 1000
}

/** Euler buckling of a uniform round shaft. Allowable is Pcr divided by the safety factor. */
export function screwBuckling(rootDiameterM: number, spanM: number, ends: ScrewEnds, modulus: number, safetyFactor: number): {
  critical: number
  allowable: number
} {
  const d = positive('Root diameter', rootDiameterM)
  const length = positive('Span', spanM)
  const e = positive('Modulus', modulus)
  const factor = positive('Safety factor', safetyFactor)
  const inertia = (Math.PI * d ** 4) / 64
  const k = SCREW_EULER_K[ends]
  const critical = (Math.PI ** 2 * e * inertia) / (k * length) ** 2
  return { critical, allowable: critical / factor }
}

export function screwStiffness(rootDiameterM: number, spanM: number, modulus: number): number {
  const d = positive('Root diameter', rootDiameterM)
  const length = positive('Span', spanM)
  const e = positive('Modulus', modulus)
  const area = (Math.PI * d ** 2) / 4
  return (area * e) / length
}

export function screwLife(dynamicAxial: number, equivalentAxial: number, rpm: number): { millionRevs: number; hours: number } {
  const millionRevs = ratingLifeMillion(dynamicAxial, equivalentAxial, 3)
  return { millionRevs, hours: lifeHours(millionRevs, rpm) }
}
