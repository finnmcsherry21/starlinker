import { invertScalar } from '@/lib/invert'

/**
 * Ideal concentric column. Euler when slender, Johnson parabola
 * (Shigley) when σ_Euler would exceed Sy/2.
 * σ_cr = Sy − (Sy² / (4 π² E)) (KL/r)²
 */

export const END_CONDITIONS = [
  { id: 'pinned', label: 'Pinned–pinned', k: 1, note: 'Both ends free to rotate, not free to sway.' },
  { id: 'fixed-free', label: 'Fixed–free', k: 2, note: 'Flagpole. The free end translates.' },
  { id: 'fixed-fixed', label: 'Fixed–fixed', k: 0.5, note: 'Both ends fixed against rotation and sway.' },
  { id: 'fixed-pinned', label: 'Fixed–pinned', k: 0.7, note: 'Design value. The theoretical factor is about 0.699.' },
] as const

export type ColumnInput = {
  modulus: number
  inertia: number
  area: number
  length: number
  kFactor: number
  yieldStrength: number | null
  applied: number
}

export type ColumnResult = {
  radius: number
  slenderness: number
  transition: number | null
  eulerLoad: number
  eulerStress: number
  governing: 'euler' | 'johnson'
  criticalStress: number
  criticalLoad: number
  safetyFactor: number
}

export function columnBuckling(input: ColumnInput): ColumnResult {
  if (!(input.modulus > 0) || !(input.inertia > 0) || !(input.area > 0)) {
    throw new Error('Modulus, inertia, and area must be positive.')
  }
  if (!(input.length > 0) || !(input.kFactor > 0)) {
    throw new Error('Length and K must be positive.')
  }
  const radius = Math.sqrt(input.inertia / input.area)
  const effective = input.kFactor * input.length
  const slenderness = effective / radius
  const eulerLoad = (Math.PI ** 2 * input.modulus * input.inertia) / effective ** 2
  const eulerStress = eulerLoad / input.area

  let governing: 'euler' | 'johnson' = 'euler'
  let criticalStress = eulerStress
  let transition: number | null = null

  if (input.yieldStrength != null && input.yieldStrength > 0) {
    transition = Math.PI * Math.sqrt((2 * input.modulus) / input.yieldStrength)
    if (slenderness < transition) {
      governing = 'johnson'
      criticalStress =
        input.yieldStrength -
        (input.yieldStrength ** 2 * slenderness ** 2) / (4 * Math.PI ** 2 * input.modulus)
      criticalStress = Math.min(input.yieldStrength, Math.max(0, criticalStress))
    }
  }

  const criticalLoad = criticalStress * input.area
  const safetyFactor = input.applied === 0 ? Number.POSITIVE_INFINITY : criticalLoad / input.applied
  return {
    radius,
    slenderness,
    transition,
    eulerLoad,
    eulerStress,
    governing,
    criticalStress,
    criticalLoad,
    safetyFactor,
  }
}

/** Length whose critical load equals the applied load. Euler and Johnson are both covered by the bracket. */
export function lengthForCriticalLoad(input: Omit<ColumnInput, 'length' | 'applied'>, load: number, guess: number): number {
  if (!(load > 0)) throw new Error('Load must be positive.')
  return invertScalar(
    (length) => columnBuckling({ ...input, length, applied: load }).criticalLoad,
    load,
    guess,
    { min: guess * 1e-3 },
  )
}
