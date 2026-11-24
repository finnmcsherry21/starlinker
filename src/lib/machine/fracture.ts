import { requireFinite } from '@/lib/validate'

/** Edge-crack tension. The 1.12 factor is the usual free-edge correction for a shallow crack. */
export function edgeCrackStressIntensity(stress: number, depth: number): number {
  const sigma = requireFinite('Stress', stress, { min: 0 })
  const crack = requireFinite('Crack depth', depth)
  if (!(crack > 0)) throw new Error('Crack depth must be positive.')
  return 1.12 * sigma * Math.sqrt(Math.PI * crack)
}

/**
 * Paris integration with a fixed cycle step. da/dN = C (ΔK)^m.
 * C and m are the material pair you enter. They are not a default steel.
 */
export function parisGrowth(input: {
  stressRange: number
  startDepth: number
  endDepth: number
  coefficient: number
  exponent: number
  cyclesPerStep: number
}): { cycles: number; steps: number } {
  const range = requireFinite('Stress range', input.stressRange, { min: 0 })
  let depth = requireFinite('Start depth', input.startDepth)
  const end = requireFinite('End depth', input.endDepth)
  const coefficient = requireFinite('Paris C', input.coefficient)
  const exponent = requireFinite('Paris m', input.exponent)
  const block = requireFinite('Cycles per step', input.cyclesPerStep, { min: 1 })
  if (!(end > depth) || !(coefficient > 0) || !(exponent > 0)) {
    throw new Error('The crack has to grow, and C and m must be positive.')
  }
  let cycles = 0
  let steps = 0
  while (depth < end && steps < 100000) {
    const rate = coefficient * edgeCrackStressIntensity(range, depth) ** exponent
    depth += rate * block
    cycles += block
    steps += 1
  }
  if (depth < end) throw new Error('The crack did not reach the end depth in 100000 steps. Use a larger step.')
  return { cycles, steps }
}
