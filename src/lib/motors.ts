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
  reasons.push('This is a sizing heuristic, not a motor catalog selection. Check the torque-speed curve at temperature.')
  return { kind: servo ? 'servo' : 'stepper', reasons }
}
