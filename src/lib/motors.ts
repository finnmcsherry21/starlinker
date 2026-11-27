import { GRAVITY } from '@/lib/constants'

export type MotionInput = {
  distance: number
  moveTime: number
  accelTime: number
}

export type MotionProfile = {
  triangular: boolean
  clamped: boolean
  accelTime: number
  coastTime: number
  decelTime: number
  peakVelocity: number
  acceleration: number
}

export function trapezoid(input: MotionInput): MotionProfile {
  if (!(input.distance > 0)) throw new Error('Move distance must be positive.')
  if (!(input.moveTime > 0)) throw new Error('Move time must be positive.')
  if (!(input.accelTime > 0)) throw new Error('Accel time must be positive.')
  const clamped = input.accelTime * 2 > input.moveTime + 1e-9
  const accelTime = clamped ? input.moveTime / 2 : input.accelTime
  const coastTime = input.moveTime - 2 * accelTime
  const peakVelocity = input.distance / (input.moveTime - accelTime)
  return {
    triangular: coastTime <= 1e-9,
    clamped,
    accelTime,
    coastTime: Math.max(0, coastTime),
    decelTime: accelTime,
    peakVelocity,
    acceleration: peakVelocity / accelTime,
  }
}

export function screwInertia(density: number, length: number, diameter: number): number {
  if (diameter === 0 || length === 0) return 0
  if (!(density > 0) || !(length > 0) || !(diameter > 0)) {
    throw new Error('Screw density, length, and diameter must be positive.')
  }
  return (Math.PI * density * length * diameter ** 4) / 32
}

export type ShaftSizing = {
  profile: MotionProfile
  shaftSpeed: number
  shaftAccel: number
  inertia: number
  loadTorque: number
  holdTorque: number
  torqueAccel: number
  torqueCoast: number
  torqueDecel: number
  torquePeak: number
  torqueRms: number
  powerPeak: number
  powerCoast: number
  cycleTime: number
}

export function sizeShaft(input: {
  profile: MotionProfile
  cycleTime: number
  inertia: number
  loadTorque: number
  holdTorque: number
  shaftSpeed: number
  shaftAccel: number
}): ShaftSizing {
  if (!(input.cycleTime + 1e-9 >= input.profile.accelTime + input.profile.coastTime + input.profile.decelTime)) {
    throw new Error('Cycle time is shorter than the move.')
  }
  if (!(input.inertia >= 0)) throw new Error('Inertia cannot be negative.')
  const inertiaTorque = input.inertia * input.shaftAccel
  const torqueAccel = input.loadTorque + inertiaTorque
  const torqueDecel = input.loadTorque - inertiaTorque
  const torquePeak = Math.max(
    Math.abs(torqueAccel),
    Math.abs(torqueDecel),
    Math.abs(input.holdTorque),
  )
  const idle = input.cycleTime - (input.profile.accelTime + input.profile.coastTime + input.profile.decelTime)
  const meanSquare =
    (torqueAccel ** 2 * input.profile.accelTime +
      input.loadTorque ** 2 * input.profile.coastTime +
      torqueDecel ** 2 * input.profile.decelTime +
      input.holdTorque ** 2 * Math.max(0, idle)) /
    input.cycleTime
  const torqueRms = Math.sqrt(Math.max(0, meanSquare))
  const speed = Math.abs(input.shaftSpeed)
  return {
    profile: input.profile,
    shaftSpeed: input.shaftSpeed,
    shaftAccel: input.shaftAccel,
    inertia: input.inertia,
    loadTorque: input.loadTorque,
    holdTorque: input.holdTorque,
    torqueAccel,
    torqueCoast: input.loadTorque,
    torqueDecel,
    torquePeak,
    torqueRms,
    powerPeak: torquePeak * speed,
    powerCoast: Math.abs(input.loadTorque) * speed,
    cycleTime: input.cycleTime,
  }
}

function efficiencyOrThrow(efficiency: number) {
  if (!(efficiency > 0) || efficiency > 1) {
    throw new Error('Efficiency must be between 0 and 1. Type 0.9 or 90%.')
  }
}

export function sizeScrew(input: {
  motion: MotionInput
  cycleTime: number
  mass: number
  processForce: number
  vertical: boolean
  lead: number
  efficiency: number
  screwDiameter: number
  screwLength: number
  screwDensity: number
  extraInertia: number
}): ShaftSizing & { reflectedInertia: number; screwInertia: number } {
  efficiencyOrThrow(input.efficiency)
  if (!(input.lead > 0)) throw new Error('Lead must be positive.')
  if (!(input.mass >= 0)) throw new Error('Mass cannot be negative.')
  const profile = trapezoid(input.motion)
  const reflectedInertia = input.mass * (input.lead / (2 * Math.PI)) ** 2
  const spinInertia = screwInertia(input.screwDensity, input.screwLength, input.screwDiameter)
  const gravity = input.vertical ? input.mass * GRAVITY : 0
  const force = input.processForce + gravity
  const perTorque = input.lead / (2 * Math.PI * input.efficiency)
  const sizing = sizeShaft({
    profile,
    cycleTime: input.cycleTime,
    inertia: reflectedInertia + spinInertia + Math.max(0, input.extraInertia),
    loadTorque: force * perTorque,
    holdTorque: gravity * perTorque,
    shaftSpeed: (profile.peakVelocity / input.lead) * 2 * Math.PI,
    shaftAccel: (profile.acceleration / input.lead) * 2 * Math.PI,
  })
  return { ...sizing, reflectedInertia, screwInertia: spinInertia }
}

export function sizeBelt(input: {
  motion: MotionInput
  cycleTime: number
  mass: number
  processForce: number
  vertical: boolean
  pulleyDiameter: number
  efficiency: number
  extraInertia: number
}): ShaftSizing & { reflectedInertia: number } {
  efficiencyOrThrow(input.efficiency)
  if (!(input.pulleyDiameter > 0)) throw new Error('Pulley diameter must be positive.')
  const radius = input.pulleyDiameter / 2
  const profile = trapezoid(input.motion)
  const reflectedInertia = input.mass * radius * radius
  const gravity = input.vertical ? input.mass * GRAVITY : 0
  const force = input.processForce + gravity
  const sizing = sizeShaft({
    profile,
    cycleTime: input.cycleTime,
    inertia: reflectedInertia + Math.max(0, input.extraInertia),
    loadTorque: (force * radius) / input.efficiency,
    holdTorque: (gravity * radius) / input.efficiency,
    shaftSpeed: profile.peakVelocity / radius,
    shaftAccel: profile.acceleration / radius,
  })
  return { ...sizing, reflectedInertia }
}

export function sizeRotary(input: {
  motion: MotionInput
  cycleTime: number
  inertia: number
  frictionTorque: number
  efficiency: number
}): ShaftSizing {
  efficiencyOrThrow(input.efficiency)
  const profile = trapezoid(input.motion)
  return sizeShaft({
    profile,
    cycleTime: input.cycleTime,
    inertia: input.inertia,
    loadTorque: input.frictionTorque / input.efficiency,
    holdTorque: 0,
    shaftSpeed: profile.peakVelocity,
    shaftAccel: profile.acceleration,
  })
}

export type DriveAdvice = {
  kind: 'stepper' | 'servo'
  reasons: string[]
}

export function recommendDrive(input: {
  rpm: number
  inertiaRatio: number | null
  torqueRms: number
  torquePeak: number
  holdTorque: number
  duty: number
}): DriveAdvice {
  const reasons: string[] = []
  let servo = false
  if (input.rpm > 1000) {
    servo = true
    reasons.push('Peak speed is above 1000 rpm, where a stepper torque curve is usually falling.')
  }
  if (input.inertiaRatio != null && input.inertiaRatio > 10) {
    servo = true
    reasons.push(`Reflected inertia is ${input.inertiaRatio.toFixed(1)}× the motor. Above about 10:1 is a poor stepper match.`)
  }
  if (input.torquePeak > 0 && input.torqueRms / input.torquePeak > 0.65 && input.duty > 0.5) {
    servo = true
    reasons.push('RMS torque stays close to peak over a long duty. That favors a servo thermal rating.')
  }
  if (input.holdTorque > 0.15 * input.torquePeak && input.torquePeak > 0) {
    reasons.push('Dwell holding torque is a real fraction of the peak. A stepper holds it; a servo wants a brake.')
  }
  if (!servo) {
    reasons.push('Speed and inertia sit in the usual stepper range for a point-to-point station axis.')
  }
  reasons.push('This is a sizing heuristic. The catalog below checks real motors against this move.')
  return { kind: servo ? 'servo' : 'stepper', reasons }
}

export type ProfileKind = 'trapezoid' | 'triangle' | 'scurve'

export type ProfileRequest = {
  kind: ProfileKind
  distance: number | null
  moveTime: number | null
  maxSpeed: number | null
  /** Constant accel for a trapezoid, or the sine peak for an S-curve. */
  peakAccel: number | null
  accelTime: number | null
  /** Share of the move spent accelerating. Used only when accel time is unknown. */
  accelFraction: number | null
}

export type SolvedMotion = MotionProfile & {
  distance: number
  moveTime: number
  /** Half-sine peak for an S-curve. Same as acceleration for a trapezoid or triangle. */
  peakAcceleration: number
  solved: string[]
}

function finitePositive(value: number | null): value is number {
  return value != null && value > 0
}

/** Fill in the move from whichever of distance, time, speed, and acceleration are known. */
export function solveProfile(input: ProfileRequest): SolvedMotion {
  const solved: string[] = []
  let distance = input.distance
  let moveTime = input.moveTime
  let accelTime = input.accelTime
  let maxSpeed = input.maxSpeed
  const peakIn = input.peakAccel
  const trapAccel = peakIn == null ? null : input.kind === 'scurve' ? (peakIn * 2) / Math.PI : peakIn

  if (input.kind === 'triangle' && finitePositive(moveTime)) {
    accelTime = moveTime / 2
  } else if (!finitePositive(accelTime) && finitePositive(input.accelFraction) && finitePositive(moveTime)) {
    if (input.accelFraction > 0.5) throw new Error('Accel fraction has to be at most half the move, or the profile is a triangle.')
    accelTime = input.accelFraction * moveTime
    solved.push('accel time')
  }

  if (input.kind === 'triangle' && finitePositive(distance) && finitePositive(trapAccel) && !finitePositive(moveTime)) {
    const speed = Math.sqrt(trapAccel * distance)
    accelTime = speed / trapAccel
    moveTime = 2 * accelTime
    maxSpeed = speed
    solved.push('move time', 'accel time', 'max speed')
  }

  if (finitePositive(distance) && finitePositive(maxSpeed) && finitePositive(trapAccel) && (!finitePositive(moveTime) || !finitePositive(accelTime))) {
    const ta = maxSpeed / trapAccel
    const reach = maxSpeed * ta
    if (distance >= reach - 1e-12) {
      const coast = (distance - reach) / maxSpeed
      moveTime = coast + 2 * ta
      accelTime = ta
    } else {
      const speed = Math.sqrt(trapAccel * distance)
      accelTime = speed / trapAccel
      moveTime = 2 * accelTime
      maxSpeed = speed
      solved.push('max speed')
    }
    solved.push('move time', 'accel time')
  }

  if (finitePositive(distance) && finitePositive(moveTime) && finitePositive(maxSpeed) && !finitePositive(accelTime)) {
    const ta = moveTime - distance / maxSpeed
    if (!(ta > 1e-9) || ta * 2 > moveTime + 1e-9) {
      throw new Error('That maximum speed does not fit. Peak speed has to sit between the average and twice the average.')
    }
    accelTime = ta
    solved.push('accel time')
  }

  if (finitePositive(distance) && finitePositive(moveTime) && finitePositive(trapAccel) && !finitePositive(accelTime)) {
    const under = moveTime * moveTime - (4 * distance) / trapAccel
    if (under < 0) throw new Error('Peak acceleration is too low to finish the move in that time.')
    const ta = (moveTime - Math.sqrt(under)) / 2
    if (!(ta > 1e-9)) throw new Error('Peak acceleration does not fit this move.')
    accelTime = ta
    solved.push('accel time')
  }

  if (!finitePositive(distance) && finitePositive(maxSpeed) && finitePositive(trapAccel) && finitePositive(moveTime)) {
    const ta = maxSpeed / trapAccel
    if (2 * ta > moveTime + 1e-9) throw new Error('The move is too short to reach that speed at that acceleration.')
    distance = maxSpeed * (moveTime - ta)
    accelTime = ta
    solved.push('distance', 'accel time')
  }

  if (!finitePositive(distance) || !finitePositive(moveTime) || !finitePositive(accelTime)) {
    throw new Error('Turn on distance and move time, or peak acceleration and maximum speed, so the profile can be solved.')
  }

  const profile = trapezoid({ distance, moveTime, accelTime })
  const peakAcceleration = input.kind === 'scurve' ? (profile.peakVelocity * Math.PI) / (2 * profile.accelTime) : profile.acceleration
  return { ...profile, distance, moveTime: profile.accelTime + profile.coastTime + profile.decelTime, peakAcceleration, solved }
}

/** Root-mean-square of a trapezoid speed, dwell included as zero. */
export function speedRms(profile: MotionProfile, cycleTime: number): number {
  if (!(cycleTime > 0)) throw new Error('Cycle time must be positive.')
  const v = profile.peakVelocity
  const integral = v * v * (profile.accelTime / 3 + profile.coastTime + profile.decelTime / 3)
  return Math.sqrt(integral / cycleTime)
}

/** Reflect a sized shaft through a gearbox. Ratio is motor turns per load turn. */
export function reflectToMotor(sizing: ShaftSizing, ratio: number, efficiency: number): ShaftSizing {
  if (!(ratio > 0)) throw new Error('Gearbox ratio must be positive.')
  efficiencyOrThrow(efficiency)
  return sizeShaft({
    profile: sizing.profile,
    cycleTime: sizing.cycleTime,
    inertia: sizing.inertia / (ratio * ratio),
    loadTorque: sizing.loadTorque / (ratio * efficiency),
    holdTorque: sizing.holdTorque / (ratio * efficiency),
    shaftSpeed: sizing.shaftSpeed * ratio,
    shaftAccel: sizing.shaftAccel * ratio,
  })
}

export type ProfileSample = { t: number; speed: number; accel: number; torque: number }

/** One cycle of shaft speed, acceleration, and torque, including the dwell. */
export function sampleCycle(input: {
  kind: ProfileKind
  profile: MotionProfile
  peakAlpha: number
  cycleTime: number
  loadTorque: number
  holdTorque: number
  inertia: number
  shaftSpeed: number
  count?: number
}): ProfileSample[] {
  const count = input.count ?? 160
  const move = input.profile.accelTime + input.profile.coastTime + input.profile.decelTime
  const samples: ProfileSample[] = []
  for (let index = 0; index <= count; index += 1) {
    const t = (input.cycleTime * index) / count
    let speedFrac = 0
    let accelFrac = 0
    if (t < move) {
      const { accelTime, coastTime, decelTime } = input.profile
      if (t < accelTime) {
        const u = accelTime === 0 ? 1 : t / accelTime
        if (input.kind === 'scurve') {
          accelFrac = Math.sin(Math.PI * u)
          speedFrac = (1 - Math.cos(Math.PI * u)) / 2
        } else {
          accelFrac = 1
          speedFrac = u
        }
      } else if (t < accelTime + coastTime) {
        speedFrac = 1
      } else {
        const u = decelTime === 0 ? 1 : (t - accelTime - coastTime) / decelTime
        if (input.kind === 'scurve') {
          accelFrac = -Math.sin(Math.PI * u)
          speedFrac = (1 + Math.cos(Math.PI * u)) / 2
        } else {
          accelFrac = -1
          speedFrac = 1 - u
        }
      }
    }
    const moving = t < move
    const torque = moving ? input.loadTorque + input.inertia * input.peakAlpha * accelFrac : input.holdTorque
    samples.push({
      t,
      speed: input.shaftSpeed * speedFrac,
      accel: input.peakAlpha * accelFrac,
      torque,
    })
  }
  return samples
}

export function summarizeSamples(samples: ProfileSample[], cycleTime: number): { torqueRms: number; torquePeak: number; speedRms: number; powerPeak: number; powerAverage: number } {
  if (samples.length < 2 || !(cycleTime > 0)) {
    return { torqueRms: 0, torquePeak: 0, speedRms: 0, powerPeak: 0, powerAverage: 0 }
  }
  let torqueSq = 0
  let speedSq = 0
  let energy = 0
  let powerPeak = 0
  let torquePeak = 0
  for (let index = 1; index < samples.length; index += 1) {
    const left = samples[index - 1]
    const right = samples[index]
    if (!left || !right) continue
    const dt = right.t - left.t
    torqueSq += 0.5 * (left.torque ** 2 + right.torque ** 2) * dt
    speedSq += 0.5 * (left.speed ** 2 + right.speed ** 2) * dt
    const leftPower = Math.abs(left.torque * left.speed)
    const rightPower = Math.abs(right.torque * right.speed)
    energy += 0.5 * (leftPower + rightPower) * dt
    powerPeak = Math.max(powerPeak, leftPower, rightPower)
    torquePeak = Math.max(torquePeak, Math.abs(left.torque), Math.abs(right.torque))
  }
  return {
    torqueRms: Math.sqrt(torqueSq / cycleTime),
    torquePeak,
    speedRms: Math.sqrt(speedSq / cycleTime),
    powerPeak,
    powerAverage: energy / cycleTime,
  }
}
