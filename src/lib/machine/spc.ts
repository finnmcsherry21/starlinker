import { requireFinite } from '@/lib/validate'

export type Capability = {
  n: number
  mean: number
  sigma: number
  cp: number | null
  cpk: number | null
  cpm: number | null
  skew: number
  warnings: string[]
}

function meanOf(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** Sample standard deviation (n − 1), the estimator NIST uses for a capability study. */
export function sampleSigma(values: number[]): number {
  if (values.length < 2) throw new Error('Need at least two measurements.')
  const mean = meanOf(values)
  const sum = values.reduce((total, value) => total + (value - mean) ** 2, 0)
  return Math.sqrt(sum / (values.length - 1))
}

export function capability(values: number[], usl: number, lsl: number, target?: number): Capability {
  if (values.length < 2) throw new Error('Need at least two measurements.')
  const clean = values.map((value, index) => requireFinite(`Measurement ${index + 1}`, value))
  const upper = requireFinite('USL', usl)
  const lower = requireFinite('LSL', lsl)
  if (!(upper > lower)) throw new Error('USL has to be above LSL.')
  const mean = meanOf(clean)
  const sigma = sampleSigma(clean)
  const aim = target == null ? (upper + lower) / 2 : requireFinite('Target', target)
  const warnings: string[] = []
  if (clean.length < 30) warnings.push(`n = ${clean.length}. Below 30 points, Cp and Cpk are a rough estimate.`)
  const m3 = clean.reduce((total, value) => total + (value - mean) ** 3, 0) / clean.length
  const skew = sigma === 0 ? 0 : m3 / sigma ** 3
  if (Math.abs(skew) > 1) warnings.push('The sample is skewed. Cp and Cpk assume a distribution that is close to normal.')
  if (sigma === 0) warnings.push('The sample has no spread. Capability is not defined.')
  const cp = sigma === 0 ? null : (upper - lower) / (6 * sigma)
  const cpk = sigma === 0 ? null : Math.min((upper - mean) / (3 * sigma), (mean - lower) / (3 * sigma))
  const cpmDenom = Math.sqrt(sigma ** 2 + (mean - aim) ** 2)
  const cpm = cpmDenom === 0 ? null : (upper - lower) / (6 * cpmDenom)
  return { n: clean.length, mean, sigma, cp, cpk, cpm, skew, warnings }
}

/** Largest sample sigma that still meets a Cpk target at this mean. */
export function sigmaForCpk(mean: number, usl: number, lsl: number, target: number): number {
  const center = requireFinite('Mean', mean)
  const upper = requireFinite('USL', usl)
  const lower = requireFinite('LSL', lsl)
  const cpk = requireFinite('Cpk target', target)
  if (!(upper > lower)) throw new Error('USL has to be above LSL.')
  if (!(cpk > 0)) throw new Error('Cpk target must be positive.')
  const room = Math.min(upper - center, center - lower)
  if (!(room > 0)) throw new Error('The mean is outside the limits, so no sigma meets the target.')
  return room / (3 * cpk)
}

export function parseMeasurements(text: string): number[] {
  const tokens = text.split(/[\s,;]+/).map((token) => token.trim()).filter(Boolean)
  if (tokens.length === 0) throw new Error('Paste at least two measurements.')
  return tokens.map((token, index) => {
    const value = Number(token)
    return requireFinite(`Measurement ${index + 1}`, value)
  })
}
