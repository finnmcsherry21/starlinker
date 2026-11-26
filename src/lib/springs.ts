/** Compression-spring rate and Wahl-corrected shear. Static only, no fatigue. */

export function wahlFactor(index: number): number {
  if (!(index > 1)) throw new Error('Spring index C = D/d must be greater than 1.')
  return (4 * index - 1) / (4 * index - 4) + 0.615 / index
}

export function springRate(shearModulus: number, wire: number, meanDiameter: number, activeCoils: number): number {
  if (!(shearModulus > 0) || !(wire > 0) || !(meanDiameter > 0) || !(activeCoils > 0)) {
    throw new Error('Modulus, wire, diameter, and active coils must be positive.')
  }
  return (shearModulus * wire ** 4) / (8 * meanDiameter ** 3 * activeCoils)
}

export function coilsForRate(shearModulus: number, wire: number, meanDiameter: number, rate: number): number {
  if (!(rate > 0)) throw new Error('Rate must be positive.')
  return (shearModulus * wire ** 4) / (8 * meanDiameter ** 3 * rate)
}

export function wireForRate(shearModulus: number, meanDiameter: number, activeCoils: number, rate: number): number {
  if (!(rate > 0) || !(shearModulus > 0) || !(meanDiameter > 0) || !(activeCoils > 0)) {
    throw new Error('Rate, modulus, diameter, and coils must be positive.')
  }
  return ((rate * 8 * meanDiameter ** 3 * activeCoils) / shearModulus) ** 0.25
}

export type SpringResult = {
  index: number
  wahl: number
  rate: number
  stress: number | null
  deflection: number | null
  safetyFactor: number | null
  solidLength: number
  totalCoils: number
}

export function compressionSpring(input: {
  shearModulus: number
  wire: number
  meanDiameter: number
  activeCoils: number
  force: number | null
  allowableShear: number | null
}): SpringResult {
  const index = input.meanDiameter / input.wire
  const wahl = wahlFactor(index)
  const rate = springRate(input.shearModulus, input.wire, input.meanDiameter, input.activeCoils)
  const totalCoils = input.activeCoils + 2
  const solidLength = input.wire * totalCoils
  if (input.force == null) {
    return {
      index,
      wahl,
      rate,
      stress: null,
      deflection: null,
      safetyFactor: null,
      solidLength,
      totalCoils,
    }
  }
  const stress = (wahl * 8 * input.force * input.meanDiameter) / (Math.PI * input.wire ** 3)
  const deflection = input.force / rate
  const safetyFactor =
    input.allowableShear != null && input.allowableShear > 0 ? input.allowableShear / stress : null
  return { index, wahl, rate, stress, deflection, safetyFactor, solidLength, totalCoils }
}
