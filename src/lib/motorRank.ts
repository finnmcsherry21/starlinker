import type { CatalogMotor, MotorFamily } from '@/lib/motorCatalog'

export type MotorDemand = {
  torquePeakNm: number
  torqueRmsNm: number
  speedRpm: number
  speedRmsRpm: number
  inertiaKgM2: number
  /** Load inertia divided by rotor inertia must be at or under this. */
  inertiaRatioTarget: number
  /** Multiplies peak and RMS torque before the catalog comparison. */
  margin: number
}

export type MotorSort = 'value' | 'price' | 'efficiency' | 'margin'

export type EfficiencyEstimate = {
  value: number
  source: 'published' | 'copper' | 'typical'
  note: string
}

export type RankedMotor = {
  motor: CatalogMotor
  pass: boolean
  nearMiss: boolean
  reasons: string[]
  usage: number
  speedUse: number
  inertiaRatio: number | null
  torqueMargin: number
  rmsMargin: number
  efficiency: EfficiencyEstimate
  totalPriceUsd: number | null
  priceNote: string
  priceScore: number
  fitScore: number
  valueScore: number
}

const PRICE_WEIGHT = 0.45
const EFFICIENCY_WEIGHT = 0.3
const FIT_WEIGHT = 0.25

export function estimateEfficiency(motor: CatalogMotor, demand: MotorDemand): EfficiencyEstimate {
  if (motor.efficiency != null && motor.efficiency > 0 && motor.efficiency <= 1) {
    return { value: motor.efficiency, source: 'published', note: 'Published shaft efficiency.' }
  }
  const omega = (Math.max(demand.speedRmsRpm, 1) * 2 * Math.PI) / 60
  if (motor.torqueConstant != null && motor.torqueConstant > 0 && motor.resistanceOhm != null && motor.resistanceOhm > 0 && demand.torqueRmsNm > 0) {
    const current = demand.torqueRmsNm / motor.torqueConstant
    const copper = 1.5 * current * current * motor.resistanceOhm
    const mechanical = demand.torqueRmsNm * omega
    const value = mechanical / (mechanical + copper)
    return {
      value: Math.min(0.97, Math.max(0.05, value)),
      source: 'copper',
      note: 'Copper-loss estimate from published Kt and winding resistance. Iron, friction, and the drive are not in it. Three-phase loss uses 1.5 I²R.',
    }
  }
  if (motor.family === 'stepper') {
    return {
      value: 0.55,
      source: 'typical',
      note: 'Typical stepper band is about 40–70%. A stepper draws current whether or not the load needs the torque, so this is an estimate, not a measured efficiency.',
    }
  }
  return {
    value: 0.85,
    source: 'typical',
    note: 'Typical brushless or servo band is about 80–90% near rated speed and torque. This motor has no published efficiency or Kt and R, so 85% is an estimate.',
  }
}

function torqueFit(usage: number): number {
  if (!(usage > 0)) return 0
  if (usage < 0.5) return usage / 0.5
  if (usage <= 0.9) return 1
  if (usage <= 1) return 1 - ((usage - 0.9) / 0.1) * 0.4
  return 0.2
}

function speedFit(family: MotorFamily, speedUse: number): number {
  if (family === 'stepper') {
    if (speedUse > 1) return 0.2
    return speedUse > 0.7 ? 0.7 : 0.9
  }
  if (speedUse >= 0.45 && speedUse <= 1) return 1
  if (speedUse < 0.45) return Math.max(0.15, speedUse / 0.45)
  return 0.25
}

function inertiaFit(ratio: number | null, target: number): number {
  if (ratio == null || !(target > 0)) return 0.75
  if (ratio <= target) return 1
  return Math.max(0.1, target / ratio)
}

function totalPrice(motor: CatalogMotor): { usd: number | null; note: string } {
  if (motor.priceUsd == null) return { usd: null, note: 'Price on request.' }
  if (motor.driveIncluded) return { usd: motor.priceUsd, note: motor.driveNote }
  if (motor.drivePriceUsd == null) return { usd: null, note: `${motor.driveNote} Motor list is $${motor.priceUsd.toFixed(2)}. The comparison does not treat a missing drive as free.` }
  return { usd: motor.priceUsd + motor.drivePriceUsd, note: `Motor $${motor.priceUsd.toFixed(2)} + drive $${motor.drivePriceUsd.toFixed(2)}.` }
}

export function scoreMotor(demand: MotorDemand, motor: CatalogMotor): Omit<RankedMotor, 'priceScore' | 'valueScore'> & { priced: number | null } {
  const reasons: string[] = []
  const needPeak = demand.torquePeakNm * demand.margin
  const needRms = demand.torqueRmsNm * demand.margin
  const torqueMargin = motor.torquePeakNm / Math.max(needPeak, 1e-9)
  const rmsMargin = motor.torqueContNm / Math.max(needRms, 1e-9)
  const usage = demand.torqueRmsNm / Math.max(motor.torqueContNm, 1e-9)
  const speedUse = demand.speedRpm / Math.max(motor.speedRatedRpm, 1)
  const inertiaRatio = motor.rotorInertia != null && motor.rotorInertia > 0 ? demand.inertiaKgM2 / motor.rotorInertia : null
  let pass = true
  if (torqueMargin < 1) {
    pass = false
    reasons.push(`Peak torque ${motor.torquePeakNm.toFixed(2)} N·m is under the ${needPeak.toFixed(2)} N·m this move needs with the margin.`)
  }
  if (rmsMargin < 1) {
    pass = false
    reasons.push(`Continuous torque ${motor.torqueContNm.toFixed(2)} N·m is under the ${needRms.toFixed(2)} N·m RMS with the margin.`)
  }
  if (speedUse > 1.02) {
    pass = false
    reasons.push(`Peak speed ${demand.speedRpm.toFixed(0)} rpm is over the ${motor.speedRatedRpm.toFixed(0)} rpm used for this motor.`)
  }
  if (inertiaRatio != null && inertiaRatio > demand.inertiaRatioTarget) {
    pass = false
    reasons.push(`Inertia ratio ${inertiaRatio.toFixed(1)} is over the ${demand.inertiaRatioTarget.toFixed(0)}:1 target.`)
  } else if (inertiaRatio == null) {
    reasons.push('Rotor inertia is not published, so the inertia ratio is not checked.')
  }
  if (motor.family === 'stepper') {
    reasons.push('Stepper current stays up at standstill. It is the cheap option and a poor efficiency option.')
  }
  if (pass) {
    if (usage >= 0.5 && usage <= 0.9) reasons.push(`RMS uses ${(usage * 100).toFixed(0)}% of continuous torque, inside the 50–90% band.`)
    else if (usage < 0.5) reasons.push(`RMS uses only ${(usage * 100).toFixed(0)}% of continuous torque. The motor is larger than the heat needs.`)
    else reasons.push(`RMS uses ${(usage * 100).toFixed(0)}% of continuous torque, above the 90% end of the efficient band.`)
    if (motor.family !== 'stepper' && speedUse < 0.45) reasons.push(`Peak speed is ${(speedUse * 100).toFixed(0)}% of rated. That is well below the efficient region for a brushless motor.`)
  }
  const efficiency = estimateEfficiency(motor, demand)
  const fitScore = torqueFit(usage) * speedFit(motor.family, speedUse) * inertiaFit(inertiaRatio, demand.inertiaRatioTarget)
  const price = totalPrice(motor)
  const checks = [torqueMargin, rmsMargin, speedUse > 1 ? 1 / speedUse : 1, inertiaRatio != null && demand.inertiaRatioTarget > 0 ? demand.inertiaRatioTarget / Math.max(inertiaRatio, 0.01) : 1]
  const worstGap = Math.min(...checks.map((value) => Math.abs(1 - value)))
  const failedCount = [torqueMargin < 1, rmsMargin < 1, speedUse > 1.02, inertiaRatio != null && inertiaRatio > demand.inertiaRatioTarget].filter(Boolean).length
  return {
    motor,
    pass,
    nearMiss: !pass && failedCount === 1 && worstGap < 0.2,
    reasons,
    usage,
    speedUse,
    inertiaRatio,
    torqueMargin,
    rmsMargin,
    efficiency,
    totalPriceUsd: price.usd,
    priceNote: price.note,
    fitScore,
    priced: price.usd,
  }
}

function sortValue(motors: RankedMotor[], sort: MotorSort): RankedMotor[] {
  const better = (a: RankedMotor, b: RankedMotor) => {
    if (sort === 'price') return (a.totalPriceUsd ?? Number.POSITIVE_INFINITY) - (b.totalPriceUsd ?? Number.POSITIVE_INFINITY)
    if (sort === 'efficiency') return b.efficiency.value - a.efficiency.value
    if (sort === 'margin') return Math.min(b.torqueMargin, b.rmsMargin) - Math.min(a.torqueMargin, a.rmsMargin)
    return b.valueScore - a.valueScore
  }
  const passing = motors.filter((motor) => motor.pass).sort(better)
  const failing = motors.filter((motor) => !motor.pass).sort(better)
  return [...passing, ...failing]
}

/** Score every motor, then put motors that miss the move after the ones that make it. */
export function rankMotors(demand: MotorDemand, motors: CatalogMotor[], sort: MotorSort): RankedMotor[] {
  const scored = motors.map((motor) => scoreMotor(demand, motor))
  const priced = scored.map((motor) => motor.priced).filter((price): price is number => price != null && price > 0)
  const cheapest = priced.length > 0 ? Math.min(...priced) : 1
  const withValue: RankedMotor[] = scored.map((motor) => {
    const priceScore = motor.priced != null && motor.priced > 0 ? cheapest / motor.priced : 0.12
    const valueScore = PRICE_WEIGHT * priceScore + EFFICIENCY_WEIGHT * motor.efficiency.value + FIT_WEIGHT * motor.fitScore
    return { ...motor, priceScore, valueScore }
  })
  return sortValue(withValue, sort)
}

export function pickBadges(ranked: RankedMotor[]): Map<string, string[]> {
  const passing = ranked.filter((motor) => motor.pass)
  const badges = new Map<string, string[]>()
  const add = (motor: RankedMotor | undefined, label: string) => {
    if (!motor) return
    badges.set(motor.motor.id, [...(badges.get(motor.motor.id) ?? []), label])
  }
  add([...passing].sort((a, b) => b.valueScore - a.valueScore)[0], 'Best value')
  add([...passing].filter((motor) => motor.totalPriceUsd != null).sort((a, b) => (a.totalPriceUsd ?? 0) - (b.totalPriceUsd ?? 0))[0], 'Cheapest')
  add([...passing].sort((a, b) => b.efficiency.value - a.efficiency.value)[0], 'Most efficient')
  add([...passing].sort((a, b) => Math.min(b.torqueMargin, b.rmsMargin) - Math.min(a.torqueMargin, a.rmsMargin))[0], 'Best margin')
  return badges
}
