import { invertScalar } from '@/lib/invert'
import { requireFinite } from '@/lib/validate'

/** Shigley Table 14-2. Lewis form factor Y for 20° full-depth teeth. Y goes with the module, not y = Y/π. */
const LEWIS_Y: Array<[number, number]> = [
  [12, 0.245],
  [13, 0.261],
  [14, 0.277],
  [15, 0.290],
  [16, 0.296],
  [17, 0.303],
  [18, 0.309],
  [19, 0.314],
  [20, 0.322],
  [21, 0.328],
  [22, 0.331],
  [24, 0.337],
  [26, 0.346],
  [28, 0.353],
  [30, 0.359],
  [34, 0.371],
  [38, 0.384],
  [43, 0.397],
  [50, 0.409],
  [60, 0.422],
  [75, 0.435],
  [100, 0.447],
  [150, 0.460],
  [300, 0.472],
  [400, 0.480],
  [1_000_000, 0.485],
]

export type GearFinish = 'cast' | 'cut' | 'hobbed' | 'ground'

export function lewisFormFactor(teeth: number): number {
  const count = requireFinite('Teeth', teeth)
  if (!(count >= 12)) throw new Error('The Lewis table used here starts at 12 teeth.')
  const last = LEWIS_Y[LEWIS_Y.length - 1]
  if (!last) throw new Error('Lewis table is empty.')
  if (count >= last[0]) return last[1]
  for (let index = 1; index < LEWIS_Y.length; index += 1) {
    const right = LEWIS_Y[index]
    const left = LEWIS_Y[index - 1]
    if (!right || !left || count > right[0]) continue
    const span = right[0] - left[0]
    const fraction = span === 0 ? 0 : (count - left[0]) / span
    return left[1] + fraction * (right[1] - left[1])
  }
  return last[1]
}

/**
 * Barth velocity factor as a load multiplier, Shigley Eqs. 14-6a–d.
 * V is pitch-line speed in m/s. Cast is the largest factor. Shaved or ground is the smallest.
 */
export function barthVelocityFactor(finish: GearFinish, velocity: number): number {
  const speed = requireFinite('Pitch-line velocity', velocity, { min: 0 })
  if (finish === 'cast') return (3.05 + speed) / 3.05
  if (finish === 'cut') return (6.1 + speed) / 6.1
  if (finish === 'hobbed') return (3.56 + Math.sqrt(speed)) / 3.56
  return (5.56 + Math.sqrt(speed)) / 5.56
}

/** AGMA elastic coefficient Cp. Stress comes out in the same pressure unit as E. */
export function elasticCoefficient(modulus1: number, poisson1: number, modulus2: number, poisson2: number): number {
  const e1 = requireFinite('Pinion modulus', modulus1)
  const e2 = requireFinite('Gear modulus', modulus2)
  const n1 = requireFinite('Pinion Poisson', poisson1)
  const n2 = requireFinite('Gear Poisson', poisson2)
  if (!(e1 > 0) || !(e2 > 0)) throw new Error('Modulus must be positive.')
  const compliance = (1 - n1 ** 2) / e1 + (1 - n2 ** 2) / e2
  if (!(compliance > 0)) throw new Error('The elastic coefficient is not real for those Poisson ratios.')
  return Math.sqrt(1 / (Math.PI * compliance))
}

export type SpurInput = {
  pinionTeeth: number
  /** Null skips the Hertz check. */
  gearTeeth: number | null
  /** Module, m. */
  module: number
  /** Pressure angle, radians. Lewis Y stays the 20° table. */
  pressureAngle: number
  /** Face width, m. */
  face: number
  /** Pinion speed, rad/s. */
  speed: number
  power: number | null
  torque: number | null
  finish: GearFinish
  pinionModulus: number
  pinionPoisson: number
  gearModulus: number | null
  gearPoisson: number | null
  bendingAllowable: number | null
  contactAllowable: number | null
}

export type SpurResult = {
  pinionDiameter: number
  gearDiameter: number | null
  velocity: number
  transmitted: number
  radial: number
  velocityFactor: number
  lewis: number
  bendingStress: number
  bendingFactor: number | null
  contactStress: number | null
  /** Load ratio (allowable / stress)². Contact stress is not linear in the load. */
  contactFactor: number | null
  elastic: number | null
  circularPitch: number
  faceMin: number
  faceMax: number
  faceBand: 'narrow' | 'typical' | 'wide'
}

export function spurGear(input: SpurInput): SpurResult {
  const pinionTeeth = requireFinite('Pinion teeth', input.pinionTeeth)
  const moduleLength = requireFinite('Module', input.module)
  const face = requireFinite('Face width', input.face)
  const speed = requireFinite('Speed', input.speed)
  const angle = requireFinite('Pressure angle', input.pressureAngle)
  if (!(pinionTeeth >= 12) || !(moduleLength > 0) || !(face > 0) || !(speed > 0)) {
    throw new Error('Pinion teeth, module, face width, and speed must be positive.')
  }
  if (!(angle > 0) || !(angle < Math.PI / 2)) throw new Error('Pressure angle must be between 0 and 90°.')
  const pinionDiameter = pinionTeeth * moduleLength
  const velocity = speed * (pinionDiameter / 2)
  const velocityFactor = barthVelocityFactor(input.finish, velocity)
  let transmitted: number
  if (input.power != null) {
    const power = requireFinite('Power', input.power)
    if (!(power > 0)) throw new Error('Power must be positive.')
    transmitted = power / velocity
  } else if (input.torque != null) {
    const torque = requireFinite('Torque', input.torque)
    if (!(torque > 0)) throw new Error('Torque must be positive.')
    transmitted = (2 * torque) / pinionDiameter
  } else {
    throw new Error('Enter a power or a torque.')
  }
  const lewis = lewisFormFactor(pinionTeeth)
  const bendingStress = (velocityFactor * transmitted) / (face * moduleLength * lewis)
  const bendingFactor = input.bendingAllowable == null ? null : requireFinite('Bending allowable', input.bendingAllowable) / bendingStress
  const circularPitch = Math.PI * moduleLength
  let gearDiameter: number | null = null
  let contactStress: number | null = null
  let contactFactor: number | null = null
  let elastic: number | null = null
  if (input.gearTeeth != null && input.gearModulus != null && input.gearPoisson != null) {
    const gearTeeth = requireFinite('Gear teeth', input.gearTeeth)
    if (!(gearTeeth >= 12)) throw new Error('Gear teeth must be at least 12 for this Lewis table.')
    gearDiameter = gearTeeth * moduleLength
    const radius1 = (pinionDiameter / 2) * Math.sin(angle)
    const radius2 = (gearDiameter / 2) * Math.sin(angle)
    elastic = elasticCoefficient(input.pinionModulus, input.pinionPoisson, input.gearModulus, input.gearPoisson)
    const inside = ((velocityFactor * transmitted) / (face * Math.cos(angle))) * (1 / radius1 + 1 / radius2)
    contactStress = -elastic * Math.sqrt(inside)
    if (input.contactAllowable != null) {
      const allowable = requireFinite('Contact allowable', input.contactAllowable)
      const ratio = allowable / Math.abs(contactStress)
      contactFactor = ratio ** 2
    }
  }
  const faceMin = 3 * circularPitch
  const faceMax = 5 * circularPitch
  const faceBand = face < faceMin ? 'narrow' : face > faceMax ? 'wide' : 'typical'
  return {
    pinionDiameter,
    gearDiameter,
    velocity,
    transmitted,
    radial: transmitted * Math.tan(angle),
    velocityFactor,
    lewis,
    bendingStress,
    bendingFactor,
    contactStress,
    contactFactor,
    elastic,
    circularPitch,
    faceMin,
    faceMax,
    faceBand,
  }
}

/** Face width that brings the bending factor to the target. Stress is linear in 1/F. */
export function faceForBendingFactor(input: SpurInput, target: number): number {
  const goal = requireFinite('Target factor', target)
  if (!(goal > 0)) throw new Error('The target factor must be positive.')
  if (input.bendingAllowable == null) throw new Error('Enter a bending allowable.')
  const width = input.face > 0 ? input.face : 0.01
  const probe = spurGear({ ...input, face: width })
  if (probe.bendingFactor == null || !(probe.bendingFactor > 0)) throw new Error('Bending factor did not compute.')
  return width * (goal / probe.bendingFactor)
}

/** Module that brings the bending factor to the target. Pitch speed and load both move with the module. */
export function moduleForBendingFactor(input: SpurInput, target: number): number {
  const goal = requireFinite('Target factor', target)
  if (!(goal > 0)) throw new Error('The target factor must be positive.')
  if (input.bendingAllowable == null) throw new Error('Enter a bending allowable.')
  const guess = input.module > 0 ? input.module : 0.002
  return invertScalar(
    (moduleLength) => {
      const result = spurGear({ ...input, module: moduleLength })
      if (result.bendingFactor == null) throw new Error('Bending factor did not compute.')
      return result.bendingFactor
    },
    goal,
    guess,
    { min: guess / 20, max: guess * 20 },
  )
}
