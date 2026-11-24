export function beltSpeed(diameter: number, omega: number): number {
  if (!(diameter > 0)) throw new Error('Pulley diameter must be positive.')
  return (diameter / 2) * omega
}

export function beltTorque(force: number, diameter: number, efficiency: number): number {
  if (!(diameter > 0)) throw new Error('Pulley diameter must be positive.')
  if (!(efficiency > 0) || efficiency > 1) throw new Error('Efficiency must be between 0 and 1.')
  return (force * (diameter / 2)) / efficiency
}

export function beltRatio(driverDiameter: number, drivenDiameter: number): number {
  if (!(driverDiameter > 0) || !(drivenDiameter > 0)) throw new Error('Both diameters must be positive.')
  return drivenDiameter / driverDiameter
}

/** Open belt. Length and wrap angles for two pulleys. */
export function openBelt(center: number, driverDiameter: number, drivenDiameter: number): {
  length: number
  smallWrap: number
  largeWrap: number
} {
  if (!(center > 0) || !(driverDiameter > 0) || !(drivenDiameter > 0)) {
    throw new Error('Center distance and both diameters must be positive.')
  }
  const large = Math.max(driverDiameter, drivenDiameter)
  const small = Math.min(driverDiameter, drivenDiameter)
  const argument = (large - small) / (2 * center)
  if (argument >= 1) throw new Error('The pulleys overlap. Increase the center distance.')
  const opening = 2 * Math.asin(argument)
  return {
    length: 2 * center + (Math.PI * (large + small)) / 2 + (large - small) ** 2 / (4 * center),
    smallWrap: Math.PI - opening,
    largeWrap: Math.PI + opening,
  }
}

export function screwLinearSpeed(revolutionsPerSecond: number, lead: number): number {
  return revolutionsPerSecond * lead
}

export function screwDriveTorque(force: number, lead: number, efficiency: number): number {
  if (!(lead > 0)) throw new Error('Lead must be positive.')
  if (!(efficiency > 0) || efficiency > 1) throw new Error('Efficiency must be between 0 and 1.')
  return (force * lead) / (2 * Math.PI * efficiency)
}

export function leadAngle(lead: number, meanDiameter: number): number {
  if (!(meanDiameter > 0) || !(lead > 0)) throw new Error('Lead and mean diameter must be positive.')
  return Math.atan(lead / (Math.PI * meanDiameter))
}

export function squareThreadLock(lead: number, meanDiameter: number, friction: number): {
  angle: number
  tangent: number
  locks: boolean
} {
  const angle = leadAngle(lead, meanDiameter)
  const tangent = Math.tan(angle)
  return { angle, tangent, locks: friction >= tangent }
}

export function gearSet(input: {
  teethIn: number
  teethOut: number
  omegaIn: number
  torqueIn: number
  efficiency: number
}): { omegaOut: number; torqueOut: number; speedRatio: number; torqueRatio: number } {
  if (!(input.teethIn > 0) || !(input.teethOut > 0)) throw new Error('Tooth counts must be positive.')
  if (!(input.efficiency > 0) || input.efficiency > 1) throw new Error('Efficiency must be between 0 and 1.')
  const speedRatio = input.teethIn / input.teethOut
  const torqueRatio = input.teethOut / input.teethIn
  return {
    speedRatio,
    torqueRatio,
    omegaOut: input.omegaIn * speedRatio,
    torqueOut: input.torqueIn * torqueRatio * input.efficiency,
  }
}

export function modulePitchDiameter(moduleLength: number, teeth: number): number {
  if (!(moduleLength > 0) || !(teeth > 0)) throw new Error('Module and tooth count must be positive.')
  return moduleLength * teeth
}

export function diametralPitchDiameter(pitchPerLength: number, teeth: number): number {
  if (!(pitchPerLength > 0) || !(teeth > 0)) throw new Error('Diametral pitch and tooth count must be positive.')
  return teeth / pitchPerLength
}
