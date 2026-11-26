/** First-mode beam frequencies use the Euler-Bernoulli coefficients. */

export const CANTILEVER_BEAM_BETA = 1.875104068
export const CANTILEVER_BEAM_LAMBDA = CANTILEVER_BEAM_BETA ** 2

export function constAccel(v0: number, acceleration: number, time: number): { velocity: number; distance: number } {
  return {
    velocity: v0 + acceleration * time,
    distance: v0 * time + 0.5 * acceleration * time * time,
  }
}

export function sdofFrequency(stiffness: number, mass: number): { omega: number; hertz: number } {
  if (!(stiffness > 0) || !(mass > 0)) throw new Error('Stiffness and mass must be positive.')
  const omega = Math.sqrt(stiffness / mass)
  return { omega, hertz: omega / (2 * Math.PI) }
}

export function massForFrequency(stiffness: number, hertz: number): number {
  if (!(stiffness > 0) || !(hertz > 0)) throw new Error('Stiffness and frequency must be positive.')
  const omega = 2 * Math.PI * hertz
  return stiffness / omega ** 2
}

export function stiffnessForFrequency(mass: number, hertz: number): number {
  if (!(mass > 0) || !(hertz > 0)) throw new Error('Mass and frequency must be positive.')
  const omega = 2 * Math.PI * hertz
  return mass * omega ** 2
}

export function cantileverTipFrequency(modulus: number, inertia: number, length: number, mass: number) {
  if (!(length > 0) || !(modulus > 0) || !(inertia > 0)) {
    throw new Error('Modulus, inertia, and length must be positive.')
  }
  const stiffness = (3 * modulus * inertia) / length ** 3
  return sdofFrequency(stiffness, mass)
}

export function simplySupportedBeamFrequency(
  modulus: number,
  inertia: number,
  massPerLength: number,
  length: number,
) {
  if (!(massPerLength > 0) || !(length > 0) || !(modulus > 0) || !(inertia > 0)) {
    throw new Error('Beam properties must be positive.')
  }
  const omega = Math.PI ** 2 * Math.sqrt((modulus * inertia) / (massPerLength * length ** 4))
  return { omega, hertz: omega / (2 * Math.PI) }
}

export function cantileverBeamFrequency(
  modulus: number,
  inertia: number,
  massPerLength: number,
  length: number,
) {
  if (!(massPerLength > 0) || !(length > 0) || !(modulus > 0) || !(inertia > 0)) {
    throw new Error('Beam properties must be positive.')
  }
  const omega = CANTILEVER_BEAM_LAMBDA * Math.sqrt((modulus * inertia) / (massPerLength * length ** 4))
  return { omega, hertz: omega / (2 * Math.PI) }
}
