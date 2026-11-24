import { requireFinite } from '@/lib/validate'

export function weibullReliability(time: number, scale: number, shape: number): number {
  const t = requireFinite('Time', time, { min: 0 })
  const eta = requireFinite('Scale', scale)
  const beta = requireFinite('Shape', shape)
  if (!(eta > 0) || !(beta > 0)) throw new Error('Scale and shape must be positive.')
  return Math.exp(-((t / eta) ** beta))
}

/** Time at which reliability is 0.9. */
export function weibullB10(scale: number, shape: number): number {
  return scale * (-Math.log(0.9)) ** (1 / shape)
}

/** Two-level factors. Effect is the mean at the high level minus the mean at the low level. */
export function twoLevelEffect(low: number[], high: number[]): number {
  if (low.length === 0 || high.length === 0) throw new Error('Each level needs a reading.')
  const mean = (values: number[]) => values.reduce((sum, value) => sum + requireFinite('Reading', value), 0) / values.length
  return mean(high) - mean(low)
}

export function smedSplit(internalMinutes: number[], externalMinutes: number[], movedToExternal: number): {
  current: number
  proposed: number
  saved: number
} {
  const internal = internalMinutes.reduce((sum, value) => sum + requireFinite('Internal', value, { min: 0 }), 0)
  const external = externalMinutes.reduce((sum, value) => sum + requireFinite('External', value, { min: 0 }), 0)
  const moved = requireFinite('Moved outside', movedToExternal, { min: 0 })
  if (moved > internal) throw new Error('You cannot move more internal time than the changeover has.')
  return { current: internal + external, proposed: internal - moved + external, saved: moved }
}

/** Rated payload is assumed to be available at the rated reach. */
export function robotMoment(mass: number, reach: number, ratedMass: number, ratedReach: number, gravity: number): {
  demand: number
  capacity: number
  factor: number
} {
  const m = requireFinite('Mass', mass, { min: 0 })
  const r = requireFinite('Reach', reach, { min: 0 })
  const rated = requireFinite('Rated mass', ratedMass)
  const ratedR = requireFinite('Rated reach', ratedReach)
  const g = requireFinite('Gravity', gravity)
  if (!(rated > 0) || !(ratedR > 0)) throw new Error('Rated mass and reach must be positive.')
  const demand = m * g * r
  const capacity = rated * g * ratedR
  return { demand, capacity, factor: demand === 0 ? Number.POSITIVE_INFINITY : capacity / demand }
}

export function rectTube(width: number, height: number, wall: number): { area: number; ix: number; iy: number } {
  const w = requireFinite('Width', width)
  const h = requireFinite('Height', height)
  const t = requireFinite('Wall', wall)
  if (!(w > 2 * t) || !(h > 2 * t) || !(t > 0)) throw new Error('The wall has to leave a hole inside the tube.')
  const innerW = w - 2 * t
  const innerH = h - 2 * t
  return {
    area: w * h - innerW * innerH,
    ix: (w * h ** 3 - innerW * innerH ** 3) / 12,
    iy: (h * w ** 3 - innerH * innerW ** 3) / 12,
  }
}

/** Screening composite for two tasks. Not the full NIOSH worksheet. CLI = LI1 + LI2 × f2 / (f1 + f2). */
export function screeningCli(li1: number, frequency1: number, li2: number, frequency2: number): number {
  const a = requireFinite('LI 1', li1, { min: 0 })
  const b = requireFinite('LI 2', li2, { min: 0 })
  const fa = requireFinite('Frequency 1', frequency1, { min: 0 })
  const fb = requireFinite('Frequency 2', frequency2, { min: 0 })
  const total = fa + fb
  if (!(total > 0)) throw new Error('The two tasks need some frequency between them.')
  const primary = a >= b ? a : b
  const other = a >= b ? b : a
  const otherFrequency = a >= b ? fb : fa
  return primary + other * (otherFrequency / total)
}
