import { requireFinite } from '@/lib/validate'

export type PressFitInput = {
  /** Interface diameter, m. */
  diameter: number
  hubOuter: number
  /** 0 for a solid shaft. */
  shaftInner: number
  /** Diametral interference, m. */
  interference: number
  length: number
  modulusShaft: number
  modulusHub: number
  poissonShaft: number
  poissonHub: number
  friction: number
}

export type PressFitResult = {
  pressure: number
  /** Hub bore. Tensile. */
  hubHoop: number
  /** Hub bore. Equals −pressure. */
  hubRadial: number
  /** Shaft bore. A solid shaft is uniform at −pressure. A hollow shaft peaks at the bore. */
  shaftHoop: number
  /** Interface. Equals −pressure. */
  shaftRadial: number
  torque: number
  axial: number
}

function positive(name: string, value: number) {
  return requireFinite(name, value, { min: 0 })
}

/** Lamé / thick-wall contact pressure from a diametral interference. Shigley press-fit. */
export function pressFit(input: PressFitInput): PressFitResult {
  const d = positive('Interface diameter', input.diameter)
  const hubOuter = positive('Hub outer diameter', input.hubOuter)
  const shaftInner = positive('Shaft bore', input.shaftInner)
  const interference = requireFinite('Interference', input.interference)
  const length = positive('Engagement length', input.length)
  const es = positive('Shaft modulus', input.modulusShaft)
  const eh = positive('Hub modulus', input.modulusHub)
  const ns = requireFinite('Shaft Poisson', input.poissonShaft)
  const nh = requireFinite('Hub Poisson', input.poissonHub)
  const mu = positive('Friction', input.friction)
  if (!(d > shaftInner)) throw new Error('The shaft bore has to be smaller than the interface.')
  if (!(hubOuter > d)) throw new Error('The hub outer diameter has to be larger than the interface.')
  if (!(es > 0) || !(eh > 0)) throw new Error('Modulus has to be positive.')
  if (!(interference > 0)) throw new Error('Interference has to be positive for a press.')
  const hubTerm = ((hubOuter ** 2 + d ** 2) / (hubOuter ** 2 - d ** 2) + nh) / eh
  const shaftTerm =
    shaftInner === 0
      ? (1 - ns) / es
      : ((d ** 2 + shaftInner ** 2) / (d ** 2 - shaftInner ** 2) - ns) / es
  const pressure = interference / (d * (hubTerm + shaftTerm))
  const hubHoop = pressure * (hubOuter ** 2 + d ** 2) / (hubOuter ** 2 - d ** 2)
  const shaftHoop = shaftInner === 0 ? -pressure : (-2 * pressure * d ** 2) / (d ** 2 - shaftInner ** 2)
  const torque = mu * pressure * Math.PI * d ** 2 * length / 2
  const axial = mu * pressure * Math.PI * d * length
  return { pressure, hubHoop, hubRadial: -pressure, shaftHoop, shaftRadial: -pressure, torque, axial }
}

/** Diametral interference that produces a chosen contact pressure. */
export function interferenceForPressure(input: Omit<PressFitInput, 'interference' | 'length' | 'friction'> & { pressure: number }): number {
  const pressure = positive('Pressure', input.pressure)
  const probe = pressFit({ ...input, interference: input.diameter * 1e-4, length: input.diameter, friction: 0.1 })
  if (!(probe.pressure > 0)) throw new Error('Could not scale the interference.')
  return (input.diameter * 1e-4) * (pressure / probe.pressure)
}

/** Hub heated, shaft left cold. Clearance is extra diametral room for assembly. */
export function assemblyTemperature(diameter: number, interference: number, hubAlpha: number, clearance = 0): number {
  return assemblyTemperatures({ diameter, interference, hubAlpha, shaftAlpha: hubAlpha, clearance }).hubHeat
}

/**
 * Temperature change that opens the fit by the interference plus the assembly clearance.
 * Heating the hub and cooling the shaft each contribute d·α·ΔT. Either one can do it alone.
 */
export function assemblyTemperatures(input: {
  diameter: number
  interference: number
  hubAlpha: number
  shaftAlpha: number
  clearance?: number
}): { hubHeat: number; shaftCool: number } {
  const d = positive('Interface diameter', input.diameter)
  const delta = positive('Interference', input.interference)
  const hubAlpha = positive('Hub expansion coefficient', input.hubAlpha)
  const shaftAlpha = positive('Shaft expansion coefficient', input.shaftAlpha)
  const extra = positive('Assembly clearance', input.clearance ?? 0)
  if (!(hubAlpha > 0) || !(shaftAlpha > 0)) throw new Error('Expansion coefficients have to be positive.')
  const room = delta + extra
  return { hubHeat: room / (hubAlpha * d), shaftCool: room / (shaftAlpha * d) }
}
