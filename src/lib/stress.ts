import type { SectionProps } from '@/lib/sections'

export type StressInput = {
  section: SectionProps
  /** Tension positive, newtons. */
  axial: number
  momentX: number
  momentY: number
  torque: number
  shear: number
  shearFactor: number | null
}

export type StressResult = {
  axial: number
  bending: number
  normalExtreme: number
  torsionShear: number | null
  transverseShear: number | null
  vonMises: number | null
  warnings: string[]
}

export function axialStress(force: number, area: number): number {
  if (!(area > 0)) throw new Error('Area must be positive.')
  return force / area
}

export function axialDeformation(force: number, length: number, area: number, modulus: number): number {
  if (!(area > 0) || !(modulus > 0) || !(length > 0)) {
    throw new Error('Length, area, and modulus must be positive.')
  }
  return (force * length) / (area * modulus)
}

export function hookeStress(modulus: number, strain: number): number {
  return modulus * strain
}

export function shearHooke(modulus: number, gamma: number): number {
  return modulus * gamma
}

export function shearModulusFromElastic(modulus: number, poisson: number): number {
  if (poisson <= -1 || poisson >= 0.5) throw new Error("Poisson's ratio must be between -1 and 0.5.")
  return modulus / (2 * (1 + poisson))
}

export function axialForceForStress(stress: number, area: number): number {
  if (!(area > 0)) throw new Error('Area must be positive.')
  return stress * area
}

export function momentForBendingStress(stress: number, outerFiber: number, inertia: number): number {
  if (!(inertia > 0) || !(outerFiber > 0)) throw new Error('Inertia and outer fiber must be positive.')
  if (!(stress >= 0)) throw new Error('Bending stress magnitude must be positive.')
  return (stress * inertia) / outerFiber
}

export function bendingStress(moment: number, outerFiber: number, inertia: number): number {
  if (!(inertia > 0) || !(outerFiber > 0)) throw new Error('Inertia and outer fiber must be positive.')
  return (Math.abs(moment) * outerFiber) / inertia
}

export function vonMisesPlane(normal: number, shear: number): number {
  return Math.sqrt(normal * normal + 3 * shear * shear)
}

export function safetyFactor(strength: number, demand: number): number {
  if (!(strength > 0)) return Number.NaN
  if (demand === 0) return Number.POSITIVE_INFINITY
  return strength / Math.abs(demand)
}

export function combinedStress(input: StressInput): StressResult {
  const { section } = input
  const warnings: string[] = []
  if (section.torsion.warning && Math.abs(input.torque) > 0) warnings.push(section.torsion.warning)

  const axial = axialStress(input.axial, section.area)
  let bending: number
  if (section.circular) {
    const moment = Math.hypot(input.momentX, input.momentY)
    bending = bendingStress(moment, section.cx, section.ix)
  } else {
    bending =
      bendingStress(input.momentX, section.cx, section.ix) +
      bendingStress(input.momentY, section.cy, section.iy)
    if (input.momentX !== 0 && input.momentY !== 0) {
      warnings.push('Bending about both axes is added at a corner. That is the worst fiber, not the average.')
    }
  }

  const normalExtreme = Math.abs(axial) + bending
  let torsionShear: number | null = null
  if (Math.abs(input.torque) > 0) {
    if (section.torsion.tauPerTorque == null) {
      warnings.push('Torque is not included. This section has no usable torsion modulus.')
    } else {
      torsionShear = Math.abs(input.torque) * section.torsion.tauPerTorque
    }
  }

  const transverseShear =
    input.shearFactor != null && section.area > 0
      ? (Math.abs(input.shear) * input.shearFactor) / section.area
      : null
  if (transverseShear && transverseShear > 0) {
    warnings.push('Transverse shear peaks at the neutral axis, where bending is zero. It is reported separately and is not inside the outer-fiber von Mises.')
  }

  const vonMises =
    Math.abs(input.torque) > 0 && torsionShear == null
      ? null
      : vonMisesPlane(normalExtreme, torsionShear ?? 0)

  return { axial, bending, normalExtreme, torsionShear, transverseShear, vonMises, warnings }
}
