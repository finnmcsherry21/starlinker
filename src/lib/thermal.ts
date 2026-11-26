export function freeExpansion(alpha: number, length: number, deltaT: number): number {
  if (!(length > 0)) throw new Error('Length must be positive.')
  return alpha * length * deltaT
}

export function temperatureForExpansion(alpha: number, length: number, growth: number): number {
  if (!(length > 0) || alpha === 0) throw new Error('Length and expansion coefficient must be non-zero.')
  return growth / (alpha * length)
}

export function lengthForExpansion(alpha: number, deltaT: number, growth: number): number {
  if (alpha === 0 || deltaT === 0) throw new Error('Expansion coefficient and temperature change must be non-zero.')
  const length = growth / (alpha * deltaT)
  if (!(length > 0)) throw new Error('That growth needs a positive length.')
  return length
}

export function alphaForExpansion(length: number, deltaT: number, growth: number): number {
  if (!(length > 0) || deltaT === 0) throw new Error('Length and temperature change must be non-zero.')
  return growth / (length * deltaT)
}

/** Heating a fully constrained bar produces compression. Returned stress is tension-positive. */
export function constrainedStress(modulus: number, alpha: number, deltaT: number): number {
  if (!(modulus > 0)) throw new Error('Modulus must be positive.')
  return -modulus * alpha * deltaT
}

export type TiedBarResult = {
  free1: number
  free2: number
  mismatch: number
  /** Positive force puts bar 1 in tension and bar 2 in compression. */
  force: number
  stress1: number
  stress2: number
}

/**
 * Two bars of equal original length, tied so they share one change in length.
 * Axial only, uniform temperature, initially stress-free.
 */
export function tiedBars(input: {
  length: number
  deltaT: number
  alpha1: number
  alpha2: number
  area1: number
  area2: number
  modulus1: number
  modulus2: number
}): TiedBarResult {
  if (!(input.length > 0)) throw new Error('Length must be positive.')
  if (!(input.area1 > 0) || !(input.area2 > 0)) throw new Error('Both areas must be positive.')
  if (!(input.modulus1 > 0) || !(input.modulus2 > 0)) throw new Error('Both moduli must be positive.')
  const free1 = freeExpansion(input.alpha1, input.length, input.deltaT)
  const free2 = freeExpansion(input.alpha2, input.length, input.deltaT)
  const mismatch = free2 - free1
  const compliance =
    input.length / (input.area1 * input.modulus1) + input.length / (input.area2 * input.modulus2)
  const force = mismatch / compliance
  return {
    free1,
    free2,
    mismatch,
    force,
    stress1: force / input.area1,
    stress2: -force / input.area2,
  }
}
