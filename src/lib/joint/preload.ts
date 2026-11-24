/**
 * Torque to preload, then the VDI 2230 tightening band, embedding, and temperature.
 * T = K F d, or Shigley's thread plus collar equation.
 * α_A = F_Mmax / F_Mmin. The torque is treated as the nominal, and the band is geometric about it.
 */

const HALF_ANGLE = Math.PI / 6

export function preloadFromFriction(input: {
  torque: number
  diameter: number
  pitch: number
  threadFriction: number
  headFriction: number
  faceDiameter: number
  holeDiameter: number
}): number {
  if (!(input.torque > 0)) throw new Error('Torque must be positive.')
  if (!(input.diameter > 0) || !(input.pitch > 0)) throw new Error('Diameter and pitch must be positive.')
  if (!(input.threadFriction >= 0) || !(input.headFriction >= 0)) throw new Error('Friction coefficients cannot be negative.')
  if (!(input.faceDiameter > input.holeDiameter) || !(input.holeDiameter > 0)) {
    throw new Error('The under-head face must be larger than the hole.')
  }
  const pitchDiameter = input.diameter - 0.649519053 * input.pitch
  const threadRadius = pitchDiameter / 2
  const collarRadius = (input.faceDiameter + input.holeDiameter) / 4
  const perForce =
    input.pitch / (2 * Math.PI) +
    (input.threadFriction * threadRadius) / Math.cos(HALF_ANGLE) +
    input.headFriction * collarRadius
  if (!(perForce > 0)) throw new Error('The torque equation did not produce a preload.')
  return input.torque / perForce
}

export function equivalentNutFactor(input: Omit<Parameters<typeof preloadFromFriction>[0], 'torque'>): number {
  const preload = preloadFromFriction({ ...input, torque: input.diameter })
  return 1 / preload
}

/**
 * Place α_A geometrically about the nominal, then apply embedding (a loss) and the signed thermal change.
 * VDI 2230 defines α_A as F_Mmax / F_Mmin. A value of 1 is perfect tightening.
 */
export function preloadBand(nominal: number, alphaA: number, embedLoss: number, thermal: number): { min: number; max: number } {
  if (!(nominal > 0)) throw new Error('Nominal preload must be positive.')
  if (!(alphaA >= 1)) throw new Error('Tightening factor α_A must be at least 1.')
  if (!(embedLoss >= 0)) throw new Error('Embedding loss cannot be negative.')
  const root = Math.sqrt(alphaA)
  return {
    min: nominal / root - embedLoss + thermal,
    max: nominal * root - embedLoss + thermal,
  }
}

export function embeddingForce(embed: number, spring: number): number {
  if (!(embed >= 0)) throw new Error('Embedding must be zero or positive.')
  if (!(spring > 0)) throw new Error('Joint spring rate must be positive.')
  return embed * spring
}

/** Positive when the members outgrow the bolt and the preload rises. */
export function thermalForce(alphaMember: number, alphaBolt: number, deltaT: number, grip: number, spring: number): number {
  if (!(grip > 0) || !(spring > 0)) throw new Error('Grip and joint spring rate must be positive.')
  return (alphaMember - alphaBolt) * deltaT * grip * spring
}

/** Thickness-weighted CTE of the clamped stack. */
export function stackAlpha(layers: { thickness: number; alpha: number }[]): number {
  const grip = layers.reduce((sum, layer) => sum + layer.thickness, 0)
  if (!(grip > 0)) throw new Error('Grip must be positive.')
  return layers.reduce((sum, layer) => sum + layer.alpha * layer.thickness, 0) / grip
}
