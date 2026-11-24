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
  hubHoop: number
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
  const torque = mu * pressure * Math.PI * d ** 2 * length / 2
  const axial = mu * pressure * Math.PI * d * length
  return { pressure, hubHoop, torque, axial }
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
  const d = positive('Interface diameter', diameter)
  const delta = positive('Interference', interference)
  const alpha = positive('Hub expansion coefficient', hubAlpha)
  const extra = positive('Assembly clearance', clearance)
  if (!(alpha > 0)) throw new Error('Hub expansion coefficient has to be positive.')
  return (delta + extra) / (alpha * d)
}
