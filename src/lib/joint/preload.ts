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
/**
 * For a fixed torque, F = T/(K d). The high nut factor gives the low preload.
 * Shigley, T = K F d.
 */
export function preloadFromNutRange(torque: number, kLow: number, kHigh: number, diameter: number): { min: number; max: number } {
  if (!(torque > 0) || !(diameter > 0)) throw new Error('Torque and diameter must be positive.')
  if (!(kLow > 0) || !(kHigh > 0)) throw new Error('Nut factors must be positive.')
  if (kHigh < kLow) throw new Error('The high nut factor must be at least the low nut factor.')
  return {
    min: torque / (kHigh * diameter),
    max: torque / (kLow * diameter),
  }
}

/**
 * One scatter model, not both.
 * VDI 2230 α_A = F_Mmax / F_Mmin already includes friction scatter, so it is not applied on top of a K range.
 * Pass a K range to use T = K F d at the two nut factors. Pass null to place α_A about the nominal.
 * Embedding and the signed thermal change are applied after the scatter choice.
 */
export function preloadEnvelope(
  nominal: number,
  alphaA: number,
  kRange: { min: number; max: number } | null,
  embedLoss: number,
  thermal: number,
): { min: number; max: number } {
  if (!(embedLoss >= 0)) throw new Error('Embedding loss cannot be negative.')
  if (kRange) return { min: kRange.min - embedLoss + thermal, max: kRange.max - embedLoss + thermal }
  return preloadBand(nominal, alphaA, embedLoss, thermal)
}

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

/**
 * Preload at several temperatures. Free expansion is Σ α t ΔT for the layers minus α_b L ΔT for the bolt.
 * The restoring force uses the series spring kb·km/(kb+km). That is the Shigley / VDI 2230 stack.
 * The lowest preload and the highest preload on the range are the extremes to check.
 */
export function thermalSweep(input: {
  layers: { thickness: number; alpha: number }[]
  boltAlpha: number
  spring: number
  installed: number
  cold: number
  hot: number
  steps: number
}): { points: { temperature: number; preload: number }[]; lowest: { temperature: number; preload: number }; highest: { temperature: number; preload: number } } {
  const steps = requireFiniteSteps(input.steps)
  if (!(input.hot > input.cold)) throw new Error('The hot temperature must be above the cold temperature.')
  if (!(input.installed > 0)) throw new Error('Installed preload must be positive.')
  const points = Array.from({ length: steps }, (_, index) => {
    const temperature = input.cold + ((input.hot - input.cold) * index) / (steps - 1)
    const preload = input.installed + thermalForce(stackAlpha(input.layers), input.boltAlpha, temperature, input.layers.reduce((sum, layer) => sum + layer.thickness, 0), input.spring)
    return { temperature, preload }
  })
  const lowest = points.reduce((best, point) => (point.preload < best.preload ? point : best))
  const highest = points.reduce((best, point) => (point.preload > best.preload ? point : best))
  return { points, lowest, highest }
}

function requireFiniteSteps(steps: number): number {
  if (!Number.isInteger(steps) || steps < 2) throw new Error('Use at least two temperature steps.')
  return steps
}

/** Thickness-weighted CTE of the clamped stack. */
export function stackAlpha(layers: { thickness: number; alpha: number }[]): number {
  const grip = layers.reduce((sum, layer) => sum + layer.thickness, 0)
  if (!(grip > 0)) throw new Error('Grip must be positive.')
  return layers.reduce((sum, layer) => sum + layer.alpha * layer.thickness, 0) / grip
}
