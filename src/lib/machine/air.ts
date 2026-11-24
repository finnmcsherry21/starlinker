import { GRAVITY } from '@/lib/constants'
import { requireFinite } from '@/lib/validate'

const ATM = 101325

function positive(name: string, value: number) {
  const next = requireFinite(name, value)
  if (!(next > 0)) throw new Error(`${name} must be positive.`)
  return next
}

export function airConsumption(input: {
  bore: number
  rod: number
  stroke: number
  gaugePressure: number
  cyclesPerMinute: number
  doubleActing: boolean
}): { freeAirPerCycle: number; litresPerMinute: number; extendVolume: number; retractVolume: number } {
  const bore = positive('Bore', input.bore)
  const rod = requireFinite('Rod', input.rod, { min: 0 })
  const stroke = positive('Stroke', input.stroke)
  const gauge = requireFinite('Gauge pressure', input.gaugePressure, { min: 0 })
  const cycles = positive('Cycles per minute', input.cyclesPerMinute)
  if (!(rod < bore)) throw new Error('The rod has to be smaller than the bore.')
  const area = (diameter: number) => (Math.PI * diameter ** 2) / 4
  const extendVolume = area(bore) * stroke
  const retractVolume = (area(bore) - area(rod)) * stroke
  const displaced = input.doubleActing ? extendVolume + retractVolume : extendVolume
  const freeAirPerCycle = displaced * ((gauge + ATM) / ATM)
  return {
    extendVolume,
    retractVolume,
    freeAirPerCycle,
    litresPerMinute: freeAirPerCycle * cycles * 1000,
  }
}

export function cyclesForBudget(litresPerMinute: number, freeAirPerCycle: number): number {
  const budget = positive('Compressor budget', litresPerMinute)
  const each = positive('Free air per cycle', freeAirPerCycle)
  return budget / (each * 1000)
}

export type VacuumOrientation = 'lift' | 'side'

export function vacuumGrip(input: {
  deltaPressure: number
  cupDiameter: number
  efficiency: number
  cups: number
  mass: number
  acceleration: number
  safetyFactor: number
  friction: number
  orientation: VacuumOrientation
}): { cupForce: number; available: number; required: number; factor: number } {
  const dp = positive('Vacuum differential', input.deltaPressure)
  const diameter = positive('Cup diameter', input.cupDiameter)
  const efficiency = requireFinite('Efficiency', input.efficiency)
  const cups = requireFinite('Cups', input.cups, { min: 1, integer: true })
  const mass = positive('Mass', input.mass)
  const accel = requireFinite('Acceleration', input.acceleration, { min: 0 })
  const factor = positive('Safety factor', input.safetyFactor)
  const mu = positive('Friction', input.friction)
  if (!(efficiency > 0) || efficiency > 1) throw new Error('Efficiency must be between 0 and 1.')
  const cupForce = dp * (Math.PI * diameter ** 2) / 4 * efficiency
  const available = cupForce * cups
  const demand = mass * (GRAVITY + accel) * factor
  const required = input.orientation === 'side' ? demand / mu : demand
  return { cupForce, available, required, factor: available / required }
}

export function cupsRequired(required: number, cupForce: number): number {
  const load = positive('Required force', required)
  const each = positive('Cup force', cupForce)
  return Math.ceil(load / each)
}

export function cupDiameterForForce(force: number, deltaPressure: number, efficiency: number): number {
  const load = positive('Cup force', force)
  const dp = positive('Vacuum differential', deltaPressure)
  const eta = requireFinite('Efficiency', efficiency)
  if (!(eta > 0) || eta > 1) throw new Error('Efficiency must be between 0 and 1.')
  return Math.sqrt((4 * load) / (dp * eta * Math.PI))
}
