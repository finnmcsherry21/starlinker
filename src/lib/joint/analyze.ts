import { threadEngagement } from '@/lib/bolts'
import { boltPattern } from '@/lib/machine/pattern'
import type { JointPoint } from '@/lib/joint/pattern'
import { embeddingForce, preloadEnvelope, preloadFromFriction, preloadFromNutRange, stackAlpha, thermalForce } from '@/lib/joint/preload'
import { boltStiffness, jointFactor, jointSpring, memberStiffness } from '@/lib/joint/stiffness'
import { preloadFromTorque } from '@/lib/bolts'

/**
 * One bolt in a joint.
 * In-plane shear is the elastic method (Shigley): primary V/n plus secondary M r / Σr².
 * Out-of-plane moment is heel-toe about the centroid: F = M y / Σy².
 * External tension is shared by C. Separation and slip use the minimum preload.
 * Yield and ultimate use the maximum preload. Margins follow NASA-STD-5020: MS = n/FS − 1.
 */

export type JointLayer = {
  name: string
  thickness: number
  modulus: number
  yield: number
  ultimate: number
  alpha: number
}

export type JointInput = {
  bolts: JointPoint[]
  diameter: number
  pitch: number
  tensileArea: number
  shankArea: number
  boltModulus: number
  boltAlpha: number
  proof: number
  boltYield: number
  boltUltimate: number
  layers: JointLayer[]
  faceDiameter: number
  holeDiameter: number
  coneHalfAngleDeg: number
  shankInGrip: number
  threadInGrip: number
  axial: number
  shearX: number
  shearY: number
  /** Used when loadPoint is null. Positive moment is counterclockwise. */
  momentZ: number
  /** Out-of-plane. Positive Mx tensions bolts at +y. Positive My tensions bolts at +x. */
  momentX: number
  momentY: number
  /** In-plane load point. When set, moment about the centroid replaces momentZ. */
  loadPoint: { x: number; y: number } | null
  limitFactor: number
  ultimateFactor: number
  preloadMode: 'nut-factor' | 'friction'
  torque: number
  nutFactor: number
  threadFriction: number
  headFriction: number
  alphaA: number
  embed: number
  deltaT: number
  /**
   * Temperature-change samples. When set, separation and slip use the lowest preload on the range
   * and bolt stress uses the highest. The single deltaT is not added on top of the range.
   */
  thermalRange?: { cold: number; hot: number; steps: number }
  interfaces: number
  friction: number
  factorYield: number
  factorUltimate: number
  factorSeparation: number
  threadsInShear: boolean
  engagement: number
  internalYield: number
  internalUltimate: number
  bearingYield: number
  /** Null uses the screening endurance. */
  endurance: number | null
  threadCut: boolean
  /** False skips the Goodman check and reports it as not evaluated. */
  evaluateFatigue?: boolean
  /** Nut-factor range. When omitted, only α_A scatters the nominal. */
  kMin?: number
  kMax?: number
  /** Shear pins or dowels. Zero count leaves the bolts to carry shear. */
  dowelCount?: number
  dowelDiameter?: number
  dowelThickness?: number
  dowelYield?: number
}

export type BoltReport = {
  id: string
  x: number
  y: number
  tensile: number
  shear: number
  axialExternal: number
  clampMin: number
  separationFactor: number
  separationMargin: number
  yieldFactor: number
  yieldMargin: number
  ultimateFactor: number
  ultimateMargin: number
  slipFactor: number
  slipMargin: number
  bearingFactor: number
  bearingMargin: number
  fatigueFactor: number
  fatigueMargin: number
  internalStripFactor: number
  externalStripFactor: number
  utilization: number
  critical: boolean
}

export type JointResult = {
  bolts: BoltReport[]
  criticalId: string
  kb: number
  km: number
  c: number
  preloadNominal: number
  preloadMin: number
  preloadMax: number
  embedLoss: number
  thermalDelta: number
  centroidX: number
  centroidY: number
  grip: number
  momentZ: number
  endurance: number
  warnings: string[]
  /** Optional inputs the user turned off. */
  skipped?: string[]
  /** Distortion-energy interaction, Shigley: (σ/Sy)² + (τ/(Sy/√3))² = 1/n². */
  interaction: string
  dowel: {
    count: number
    shearStress: number
    bearingStress: number
    shearFactor: number
    bearingFactor: number
  } | null
  thermal?: {
    points: { temperature: number; preload: number }[]
    lowest: { temperature: number; preload: number }
    highest: { temperature: number; preload: number }
    /** Preload at the higher extreme, divided by the tensile stress area. */
    peakStress: number
  }
  /** Temperature change, in kelvin, that sets separation and slip, and the one that sets bolt stress. */
  governing?: { separationAt: number; stressAt: number }
}

export function screeningEndurance(ultimate: number, cut: boolean): number {
  if (!(ultimate > 0)) throw new Error('Bolt ultimate strength must be positive.')
  const base = Math.min(0.5 * ultimate, 700e6)
  return cut ? 0.7 * base : base
}

/**
 * Shigley repeated-load Goodman factor. Preload is fixed; the factor multiplies the external cycle.
 * n = Se (Sut − σi) / [σa (Sut + Se)], with σa = C P / (2 At) and σm = σi + σa.
 */
export function goodmanRepeated(endurance: number, ultimate: number, preloadStress: number, alternating: number): number {
  if (!(endurance > 0) || !(ultimate > 0)) throw new Error('Endurance and ultimate strength must be positive.')
  if (alternating <= 0) return Number.POSITIVE_INFINITY
  if (preloadStress >= ultimate) return 0
  if (preloadStress < 0) throw new Error('Preload stress cannot be negative.')
  return (endurance * (ultimate - preloadStress)) / (alternating * (ultimate + endurance))
}

function positive(value: number, message: string): void {
  if (!(value > 0) || !Number.isFinite(value)) throw new Error(message)
}

function margin(factor: number, required: number): number {
  if (!Number.isFinite(factor)) return Number.POSITIVE_INFINITY
  return factor / required - 1
}

function demand(factor: number, required: number): number {
  if (!Number.isFinite(factor)) return 0
  if (factor <= 0) return Number.POSITIVE_INFINITY
  return required / factor
}

function interaction(normal: number, shear: number, normalStrength: number, shearStrength: number): number {
  const tension = Math.max(0, normal)
  const slip = Math.max(0, shear)
  if (tension === 0 && slip === 0) return Number.POSITIVE_INFINITY
  const a = tension / normalStrength
  const b = slip / shearStrength
  const combined = Math.hypot(a, b)
  return combined > 0 ? 1 / combined : Number.POSITIVE_INFINITY
}

function axialShares(bolts: { dx: number; dy: number }[], axial: number, momentX: number, momentY: number): number[] {
  let sumX2 = 0
  let sumY2 = 0
  for (const bolt of bolts) {
    sumX2 += bolt.dx * bolt.dx
    sumY2 += bolt.dy * bolt.dy
  }
  if (momentX !== 0 && sumY2 === 0) throw new Error('An x-moment needs bolts spread in y.')
  if (momentY !== 0 && sumX2 === 0) throw new Error('A y-moment needs bolts spread in x.')
  return bolts.map((bolt) => axial / bolts.length + (sumY2 === 0 ? 0 : (momentX * bolt.dy) / sumY2) + (sumX2 === 0 ? 0 : (momentY * bolt.dx) / sumX2))
}

export function analyzeJoint(input: JointInput): JointResult {
  if (input.bolts.length < 1) throw new Error('Add at least one bolt.')
  positive(input.diameter, 'Diameter must be positive.')
  positive(input.pitch, 'Pitch must be positive.')
  positive(input.tensileArea, 'Tensile area must be positive.')
  positive(input.shankArea, 'Shank area must be positive.')
  positive(input.boltModulus, 'Bolt modulus must be positive.')
  positive(input.boltYield, 'Bolt yield must be positive.')
  positive(input.boltUltimate, 'Bolt ultimate must be positive.')
  positive(input.proof, 'Proof strength must be positive.')
  positive(input.faceDiameter, 'Bearing face must be positive.')
  positive(input.holeDiameter, 'Hole diameter must be positive.')
  if (!(input.coneHalfAngleDeg > 0) || !(input.coneHalfAngleDeg < 90)) throw new Error('Cone half-angle must be between 0° and 90°.')
  if (input.shankInGrip < 0 || input.threadInGrip < 0) throw new Error('Grip lengths cannot be negative.')
  positive(input.limitFactor, 'Limit load factor must be positive.')
  positive(input.ultimateFactor, 'Ultimate load factor must be positive.')
  positive(input.factorYield, 'Yield factor of safety must be positive.')
  positive(input.factorUltimate, 'Ultimate factor of safety must be positive.')
  positive(input.factorSeparation, 'Separation factor of safety must be positive.')
  positive(input.engagement, 'Thread engagement must be positive.')
  positive(input.internalYield, 'Internal thread yield must be positive.')
  positive(input.internalUltimate, 'Internal thread ultimate must be positive.')
  positive(input.bearingYield, 'Bearing yield must be positive.')
  if (!Number.isInteger(input.interfaces) || input.interfaces < 0) throw new Error('Friction interfaces must be a whole number.')
  if (!(input.friction >= 0)) throw new Error('Joint friction cannot be negative.')
  if (input.faceDiameter <= input.holeDiameter) throw new Error('The bearing face must be larger than the hole.')

  const grip = input.layers.reduce((sum, layer) => sum + layer.thickness, 0)
  if (Math.abs(input.shankInGrip + input.threadInGrip - grip) > 1e-6) {
    throw new Error('Shank plus thread inside the grip must equal the clamped thickness.')
  }

  const alpha = (input.coneHalfAngleDeg * Math.PI) / 180
  const kb = boltStiffness(input.shankArea, input.tensileArea, input.boltModulus, input.shankInGrip, input.threadInGrip)
  // Shigley's cone uses the bolt diameter, not the clearance hole.
  const km = memberStiffness(input.layers, input.diameter, input.faceDiameter, alpha)
  const c = jointFactor(kb, km)
  const spring = jointSpring(kb, km)
  const embedLoss = embeddingForce(input.embed, spring)
  const nominal =
    input.preloadMode === 'nut-factor'
      ? preloadFromTorque(input.torque, input.nutFactor, input.diameter)
      : preloadFromFriction({
          torque: input.torque,
          diameter: input.diameter,
          pitch: input.pitch,
          threadFriction: input.threadFriction,
          headFriction: input.headFriction,
          faceDiameter: input.faceDiameter,
          holeDiameter: input.holeDiameter,
        })
  const kRange =
    input.preloadMode === 'nut-factor' && input.kMin != null && input.kMax != null
      ? preloadFromNutRange(input.torque, input.kMin, input.kMax, input.diameter)
      : null
  const stack = stackAlpha(input.layers)
  const atTemperature = (temperature: number) => {
    const change = thermalForce(stack, input.boltAlpha, temperature, grip, spring)
    const band = preloadEnvelope(nominal, input.alphaA, kRange, embedLoss, change)
    return { temperature, change, rawMin: band.min, min: Math.max(0, band.min), max: Math.max(0, band.max), center: nominal + change }
  }
  let sampleAt: ReturnType<typeof atTemperature>
  let governing: JointResult['governing']
  let thermal: JointResult['thermal']
  if (input.thermalRange) {
    const { cold, hot, steps } = input.thermalRange
    if (!Number.isInteger(steps) || steps < 2) throw new Error('Use at least two temperature steps.')
    if (!(hot > cold)) throw new Error('The hot temperature must be above the cold temperature.')
    const samples = Array.from({ length: steps }, (_, index) => atTemperature(cold + ((hot - cold) * index) / (steps - 1)))
    const low = samples.reduce((best, sample) => (sample.rawMin < best.rawMin ? sample : best))
    const high = samples.reduce((best, sample) => (sample.max > best.max ? sample : best))
    const centerLow = samples.reduce((best, sample) => (sample.center < best.center ? sample : best))
    const centerHigh = samples.reduce((best, sample) => (sample.center > best.center ? sample : best))
    sampleAt = { ...high, rawMin: low.rawMin, min: low.min, max: high.max }
    governing = { separationAt: low.temperature, stressAt: high.temperature }
    thermal = {
      points: samples.map((sample) => ({ temperature: sample.temperature, preload: sample.center })),
      lowest: { temperature: centerLow.temperature, preload: centerLow.center },
      highest: { temperature: centerHigh.temperature, preload: centerHigh.center },
      peakStress: Math.max(centerLow.center, centerHigh.center) / input.tensileArea,
    }
  } else {
    sampleAt = atTemperature(input.deltaT)
    governing = undefined
    thermal = undefined
  }
  const thermalDelta = sampleAt.change
  const preloadMin = sampleAt.min
  const preloadMax = sampleAt.max

  let cx = 0
  let cy = 0
  for (const bolt of input.bolts) {
    cx += bolt.x
    cy += bolt.y
  }
  cx /= input.bolts.length
  cy /= input.bolts.length
  const local = input.bolts.map((bolt) => ({ ...bolt, dx: bolt.x - cx, dy: bolt.y - cy }))

  const momentZ = input.loadPoint
    ? (input.loadPoint.x - cx) * input.shearY - (input.loadPoint.y - cy) * input.shearX
    : input.momentZ

  const shearLimit = boltPattern(input.bolts, input.shearX * input.limitFactor, input.shearY * input.limitFactor, momentZ * input.limitFactor)
  const shearUlt = boltPattern(input.bolts, input.shearX * input.ultimateFactor, input.shearY * input.ultimateFactor, momentZ * input.ultimateFactor)
  const faLimit = axialShares(local, input.axial * input.limitFactor, input.momentX * input.limitFactor, input.momentY * input.limitFactor)
  const faUlt = axialShares(local, input.axial * input.ultimateFactor, input.momentX * input.ultimateFactor, input.momentY * input.ultimateFactor)

  const shearArea = input.threadsInShear ? input.tensileArea : input.shankArea
  const endurance = input.endurance ?? screeningEndurance(input.boltUltimate, input.threadCut)
  const bearingArea = (Math.PI / 4) * (input.faceDiameter ** 2 - input.holeDiameter ** 2)
  const warnings: string[] = []
  if (sampleAt.rawMin <= 0) warnings.push('Minimum preload is zero or negative after embedding and temperature. The joint may not stay closed.')
  if (preloadMax <= 0) warnings.push('Maximum preload is zero. There is nothing to check the bolt against.')
  if (input.threadCut) warnings.push('Cut threads use 0.7 on the screening endurance. That is a screen, not a code value.')
  if (input.endurance == null) warnings.push('Endurance is the screening value min(0.5 Sut, 700 MPa), with 0.7 if the threads are cut. It is not Shigley Table 8-17.')

  const reports: BoltReport[] = input.bolts.map((bolt, index) => {
    const fa = faLimit[index] ?? 0
    const faU = faUlt[index] ?? 0
    const tension = Math.max(0, fa)
    const tensionU = Math.max(0, faU)
    const tensile = preloadMax + c * tension
    const tensileUlt = preloadMax + c * tensionU
    const shear = shearLimit.bolts[index]?.magnitude ?? 0
    const shearU = shearUlt.bolts[index]?.magnitude ?? 0
    const clamp = preloadMin - (1 - c) * tension
    const separationFactor = tension <= 0 ? Number.POSITIVE_INFINITY : preloadMin / ((1 - c) * tension)
    const sigma = tensile / input.tensileArea
    const sigmaU = tensileUlt / input.tensileArea
    const tau = shear / shearArea
    const tauU = shearU / shearArea
    const yieldFactor = interaction(sigma, tau, input.boltYield, input.boltYield / Math.sqrt(3))
    const ultimateFactor = interaction(sigmaU, tauU, input.boltUltimate, input.boltUltimate / Math.sqrt(3))
    const clampForce = Math.max(0, clamp)
    const slipCapacity = input.friction * clampForce * input.interfaces
    const slipFactor = shear <= 0 ? Number.POSITIVE_INFINITY : slipCapacity / shear
    const bearingStress = tensile / bearingArea
    const bearingFactor = bearingStress <= 0 ? Number.POSITIVE_INFINITY : input.bearingYield / bearingStress
    const alternating = (c * tension) / (2 * input.tensileArea)
    const fatigueFactor = input.evaluateFatigue === false
      ? Number.POSITIVE_INFINITY
      : goodmanRepeated(endurance, input.boltUltimate, preloadMax / input.tensileArea, alternating)
    const internal = threadEngagement({
      diameter: input.diameter,
      length: input.engagement,
      tensileArea: input.tensileArea,
      boltUltimate: input.boltUltimate,
      memberYield: input.internalYield,
      memberUltimate: input.internalUltimate,
      preload: Math.max(tensileUlt, 1e-9),
    })
    const external = threadEngagement({
      diameter: input.diameter,
      length: input.engagement,
      tensileArea: input.tensileArea,
      boltUltimate: input.boltUltimate,
      memberYield: input.boltYield,
      memberUltimate: input.boltUltimate,
      preload: Math.max(tensileUlt, 1e-9),
    })
    const internalStripFactor = internal.ultimateFactor
    const externalStripFactor = external.ultimateFactor
    const utilization = Math.max(
      demand(yieldFactor, input.factorYield),
      demand(ultimateFactor, input.factorUltimate),
      demand(separationFactor, input.factorSeparation),
      demand(slipFactor, input.factorSeparation),
      demand(bearingFactor, input.factorYield),
      demand(fatigueFactor, input.factorYield),
      demand(internalStripFactor, input.factorUltimate),
      demand(externalStripFactor, input.factorUltimate),
    )
    return {
      id: bolt.id,
      x: bolt.x,
      y: bolt.y,
      tensile,
      shear,
      axialExternal: fa,
      clampMin: clamp,
      separationFactor,
      separationMargin: margin(separationFactor, input.factorSeparation),
      yieldFactor,
      yieldMargin: margin(yieldFactor, input.factorYield),
      ultimateFactor,
      ultimateMargin: margin(ultimateFactor, input.factorUltimate),
      slipFactor,
      slipMargin: margin(slipFactor, input.factorSeparation),
      bearingFactor,
      bearingMargin: margin(bearingFactor, input.factorYield),
      fatigueFactor,
      fatigueMargin: margin(fatigueFactor, input.factorYield),
      internalStripFactor,
      externalStripFactor,
      utilization,
      critical: false,
    }
  })

  let critical = 0
  for (let index = 1; index < reports.length; index += 1) {
    if ((reports[index]?.utilization ?? 0) > (reports[critical]?.utilization ?? 0)) critical = index
  }
  const chosen = reports[critical]
  if (!chosen) throw new Error('The pattern produced no bolts.')
  chosen.critical = true

  const groupShear = Math.hypot(
    shearLimit.bolts.reduce((sum, bolt) => sum + bolt.fx, 0),
    shearLimit.bolts.reduce((sum, bolt) => sum + bolt.fy, 0),
  )
  const dowelCount = input.dowelCount ?? 0
  let dowel: JointResult['dowel'] = null
  if (dowelCount > 0) {
    if (!Number.isInteger(dowelCount)) throw new Error('Dowel count must be a whole number.')
    const diameter = input.dowelDiameter ?? 0
    const thickness = input.dowelThickness ?? 0
    const yieldStrength = input.dowelYield ?? 0
    if (!(diameter > 0) || !(thickness > 0) || !(yieldStrength > 0)) throw new Error('Dowel diameter, thickness, and yield must be positive.')
    const area = dowelCount * (Math.PI / 4) * diameter * diameter
    const bearing = dowelCount * diameter * thickness
    const shearStress = groupShear / area
    const bearingStress = groupShear / bearing
    dowel = {
      count: dowelCount,
      shearStress,
      bearingStress,
      shearFactor: groupShear === 0 ? Number.POSITIVE_INFINITY : (0.577 * yieldStrength) / shearStress,
      bearingFactor: groupShear === 0 ? Number.POSITIVE_INFINITY : yieldStrength / bearingStress,
    }
    warnings.push('Dowels are checked in shear and bearing for the whole pattern shear. Friction grip is still reported on each bolt.')
  }

  return {
    bolts: reports,
    criticalId: chosen.id,
    kb,
    km,
    c,
    preloadNominal: nominal,
    preloadMin,
    preloadMax,
    embedLoss,
    thermalDelta,
    centroidX: cx,
    centroidY: cy,
    grip,
    momentZ,
    endurance,
    warnings,
    interaction: '(σ/Sy)² + (τ/(Sy/√3))² = 1/n². Distortion-energy, Shigley.',
    dowel,
    thermal,
    governing,
  }
}

export function formatTemperatureChange(kelvin: number): string {
  const rounded = Math.round(kelvin * 10) / 10
  return `${rounded > 0 ? '+' : ''}${rounded} °C`
}

export function jointSummary(name: string, result: JointResult): string {
  const bolt = result.bolts.find((entry) => entry.critical) ?? result.bolts[0]
  const n = (value: number) => (Number.isFinite(value) ? value.toFixed(2) : '∞')
  const kn = (value: number) => `${(value / 1000).toFixed(2)} kN`
  return [
    `${name}: C = ${result.c.toFixed(3)}, kb = ${(result.kb / 1e9).toFixed(3)} GN/m, km = ${(result.km / 1e9).toFixed(3)} GN/m.`,
    `Preload nominal ${kn(result.preloadNominal)}, min ${kn(result.preloadMin)}, max ${kn(result.preloadMax)}.`,
    bolt
      ? `Critical bolt ${bolt.id}: tension ${kn(bolt.tensile)}, shear ${kn(bolt.shear)}, yield n ${n(bolt.yieldFactor)} (MS ${n(bolt.yieldMargin)}), ultimate n ${n(bolt.ultimateFactor)} (MS ${n(bolt.ultimateMargin)}), separation n ${n(bolt.separationFactor)}, slip n ${n(bolt.slipFactor)}, fatigue n ${n(bolt.fatigueFactor)}.`
      : 'No bolt.',
    result.governing
      ? `Separation and slip use the preload at ${formatTemperatureChange(result.governing.separationAt)}. Bolt stress uses the preload at ${formatTemperatureChange(result.governing.stressAt)}.`
      : '',
    result.skipped?.length ? `Not evaluated (input off): ${result.skipped.join(', ')}.` : '',
    ...result.warnings,
  ].filter(Boolean).join(' ')
}
