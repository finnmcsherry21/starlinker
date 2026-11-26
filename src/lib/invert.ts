import { requireFinite } from '@/lib/validate'

/**
 * Find x such that evaluate(x) = target.
 * Expands a bracket around the guess, then bisects. Works when the relation rises or falls.
 */
export function invertScalar(
  evaluate: (value: number) => number,
  target: number,
  guess: number,
  bounds?: { min?: number; max?: number },
): number {
  const goal = requireFinite('Target', target)
  const start = requireFinite('Guess', guess)
  const min = bounds?.min ?? Number.NEGATIVE_INFINITY
  const max = bounds?.max ?? Number.POSITIVE_INFINITY
  if (!(max > min)) throw new Error('The search range is empty.')
  const f = (value: number) => {
    const result = evaluate(value)
    if (!Number.isFinite(result)) throw new Error('The relation did not return a number.')
    return result - goal
  }
  const clamp = (value: number) => Math.min(max, Math.max(min, value))
  const samples: { x: number; y: number }[] = []
  const consider = (value: number) => {
    const x = clamp(value)
    const y = safe(f, x)
    if (y == null) return
    if (Math.abs(y) <= Math.max(1e-12, Math.abs(goal) * 1e-9)) return x
    samples.push({ x, y })
    return undefined
  }
  const exact = consider(start)
  if (exact != null) return exact
  const span = Math.abs(start) > 0 ? Math.abs(start) : 1
  for (let step = -24; step <= 24; step += 1) {
    const hit = consider(start === 0 ? step * 0.25 : start * 2 ** (step / 4))
    if (hit != null) return hit
    const linear = consider(start + (step / 8) * span)
    if (linear != null) return linear
  }
  samples.sort((a, b) => a.x - b.x)
  let lo = samples[0]?.x
  let hi = samples[1]?.x
  let flo = samples[0]?.y
  let fhi = samples[1]?.y
  let nearest = Number.POSITIVE_INFINITY
  for (let index = 1; index < samples.length; index += 1) {
    const previous = samples[index - 1]
    const current = samples[index]
    if (!previous || !current || !(current.x > previous.x) || previous.y * current.y > 0) continue
    const distance = Math.abs((previous.x + current.x) / 2 - start)
    if (distance < nearest) {
      nearest = distance
      lo = previous.x
      hi = current.x
      flo = previous.y
      fhi = current.y
    }
  }
  if (lo == null || hi == null || flo == null || fhi == null || !(hi > lo) || flo * fhi > 0) {
    throw new Error('Could not bracket a solution for that target.')
  }
  for (let step = 0; step < 70; step += 1) {
    const mid = (lo + hi) / 2
    const fm = f(mid)
    if (Math.abs(fm) <= Math.max(1e-12, Math.abs(goal) * 1e-9)) return mid
    if (flo == null || !Number.isFinite(flo)) throw new Error('Could not bracket a solution for that target.')
    if (flo * fm <= 0) {
      hi = mid
      fhi = fm
    } else {
      lo = mid
      flo = fm
    }
  }
  return (lo + hi) / 2
}

function safe(f: (value: number) => number, value: number): number | null {
  try {
    const result = f(value)
    return Number.isFinite(result) ? result : null
  } catch {
    return null
  }
}

/** Solve one input of a scalar equation so the named output hits the target. The other inputs stay put. */
export function invertInput(
  solve: (values: Record<string, number>) => Record<string, number>,
  inputs: Record<string, number>,
  unknown: string,
  output: string,
  target: number,
): number {
  const guess = inputs[unknown]
  if (!Number.isFinite(guess)) throw new Error('The unknown needs a starting value.')
  return invertScalar(
    (value) => {
      const outputs = solve({ ...inputs, [unknown]: value })
      const found = outputs[output]
      if (found == null || !Number.isFinite(found)) throw new Error('That output is not in the equation.')
      return found
    },
    target,
    guess === 0 ? 1 : guess,
  )
}
