import { requireFinite } from '@/lib/validate'

export type Severity = 'S1' | 'S2'
export type Frequency = 'F1' | 'F2'
export type Avoidance = 'P1' | 'P2'
export type PerformanceLevel = 'a' | 'b' | 'c' | 'd' | 'e'

const GRAPH: Record<string, PerformanceLevel> = {
  S1F1P1: 'a',
  S1F1P2: 'b',
  S1F2P1: 'b',
  S1F2P2: 'c',
  S2F1P1: 'c',
  S2F1P2: 'd',
  S2F2P1: 'd',
  S2F2P2: 'e',
}

/** ISO 13849-1 risk graph. A triage of PLr, not a certified performance level. */
export function requiredPerformance(severity: Severity, frequency: Frequency, avoidance: Avoidance): PerformanceLevel {
  return GRAPH[`${severity}${frequency}${avoidance}`]
}

export function liftingLug(input: {
  load: number
  width: number
  thickness: number
  hole: number
  /** Distance from the hole center to the free edge, along the load. */
  edge: number
  yieldStrength: number
}): { tension: number; bearing: number; shear: number; factor: number } {
  const load = requireFinite('Load', input.load)
  const width = requireFinite('Width', input.width)
  const thickness = requireFinite('Thickness', input.thickness)
  const hole = requireFinite('Hole', input.hole)
  const edge = requireFinite('Edge distance', input.edge)
  const sy = requireFinite('Yield strength', input.yieldStrength)
  if (!(load > 0) || !(width > hole) || !(thickness > 0) || !(hole > 0) || !(sy > 0)) {
    throw new Error('Load, thickness, hole, and yield must be positive, and the plate wider than the hole.')
  }
  const ligament = edge - hole / 2
  if (!(ligament > 0)) throw new Error('The edge distance has to leave material beyond the hole.')
  const tension = load / ((width - hole) * thickness)
  const bearing = load / (hole * thickness)
  const shear = load / (2 * ligament * thickness)
  const shearAllow = 0.577 * sy
  const factor = Math.min(sy / tension, sy / bearing, shearAllow / shear)
  return { tension, bearing, shear, factor }
}
