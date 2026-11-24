import type { StackContributor } from '@/lib/stack'
import { requireFinite } from '@/lib/validate'

function mulberry32(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function normal(random: () => number): number {
  const u = Math.max(random(), 1e-12)
  const v = random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/**
 * Independent contributors. Uniform draws fill ±tolerance.
 * Normal draws treat the tolerance as ±3σ, the usual process-limit reading of a drawing tolerance.
 */
export function monteCarloStack(
  rows: StackContributor[],
  samples: number,
  seed: number,
  distribution: 'uniform' | 'normal',
): { mean: number; std: number; low: number; high: number } {
  const n = requireFinite('Samples', samples, { min: 20, integer: true })
  const random = mulberry32(requireFinite('Seed', seed))
  if (rows.length === 0) throw new Error('Add a contributor before a Monte Carlo run.')
  const draws: number[] = []
  for (let sample = 0; sample < n; sample += 1) {
    let total = 0
    for (const row of rows) {
      const span = distribution === 'uniform' ? (random() * 2 - 1) * row.tolerance : (normal(random) * row.tolerance) / 3
      total += row.direction * row.nominal + span
    }
    draws.push(total)
  }
  const mean = draws.reduce((sum, value) => sum + value, 0) / n
  const variance = draws.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1)
  const sorted = [...draws].sort((a, b) => a - b)
  return {
    mean,
    std: Math.sqrt(variance),
    low: sorted[Math.floor(0.01 * (n - 1))],
    high: sorted[Math.ceil(0.99 * (n - 1))],
  }
}
