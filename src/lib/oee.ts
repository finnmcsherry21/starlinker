import { requireFinite } from '@/lib/validate'

export type TaktInput = {
  /** Minutes the line is actually available in the window. */
  availableMinutes: number
  /** Units the customer or the line requires in that window. */
  demand: number
  /** Minutes scheduled, including planned downtime. */
  plannedMinutes: number
  /** Minutes the station was actually running. */
  runMinutes: number
  /** Ideal cycle time, seconds per good-or-attempted unit. */
  idealSeconds: number
  /** Measured cycle, seconds. Blank in the UI passes null and the ideal time is used for the takt comparison. */
  measuredSeconds: number | null
  totalCount: number
  goodCount: number
}

export type TaktResult = {
  taktMinutes: number
  taktSeconds: number
  availability: number
  performance: number
  quality: number
  oee: number
  compareSeconds: number
  fitsTakt: boolean
  warnings: string[]
}

export function taktAndOee(input: TaktInput): TaktResult {
  const available = requireFinite('Available time', input.availableMinutes, { min: 0 })
  const demand = requireFinite('Demand', input.demand, { min: 1, integer: true })
  const planned = requireFinite('Planned time', input.plannedMinutes, { min: 0 })
  const run = requireFinite('Run time', input.runMinutes, { min: 0 })
  const ideal = requireFinite('Ideal cycle', input.idealSeconds, { min: 0 })
  const total = requireFinite('Total count', input.totalCount, { min: 0, integer: true })
  const good = requireFinite('Good count', input.goodCount, { min: 0, integer: true })
  if (input.measuredSeconds != null) requireFinite('Measured cycle', input.measuredSeconds, { min: 0 })
  if (run > planned) throw new Error('Run time cannot be longer than planned time.')
  if (good > total) throw new Error('Good count cannot exceed the total count.')
  if (available === 0) throw new Error('Available time must be greater than zero.')

  const warnings: string[] = []
  const taktMinutes = available / demand
  const taktSeconds = taktMinutes * 60
  const availability = planned === 0 ? 0 : run / planned
  const performance = run === 0 || total === 0 ? 0 : (ideal * total) / (run * 60)
  const quality = total === 0 ? 0 : good / total
  if (performance > 1) {
    warnings.push('Performance is over 100%. The ideal cycle is slower than what the count and run time imply, or the count is high.')
  }
  if (availability === 0) warnings.push('Run time is zero, so availability and OEE are zero.')
  const compareSeconds = input.measuredSeconds ?? ideal
  return {
    taktMinutes,
    taktSeconds,
    availability,
    performance,
    quality,
    oee: availability * performance * quality,
    compareSeconds,
    fitsTakt: compareSeconds <= taktSeconds,
    warnings,
  }
}

/** Demand that produces a chosen takt. Takt seconds = available minutes / demand × 60. */
export function demandForTakt(availableMinutes: number, taktSeconds: number): number {
  if (!(availableMinutes > 0) || !(taktSeconds > 0)) throw new Error('Available time and takt must be positive.')
  return (availableMinutes * 60) / taktSeconds
}

export function availableForTakt(demand: number, taktSeconds: number): number {
  if (!(demand > 0) || !(taktSeconds > 0)) throw new Error('Demand and takt must be positive.')
  return (demand * taktSeconds) / 60
}

/** Quality that produces a chosen OEE once availability and performance are known. */
export function qualityForOee(availability: number, performance: number, oee: number): number {
  if (!(availability > 0) || !(performance > 0)) throw new Error('Availability and performance must be positive.')
  return oee / (availability * performance)
}
