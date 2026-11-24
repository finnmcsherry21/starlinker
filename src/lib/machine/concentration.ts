import { requireFinite } from '@/lib/validate'

type Coeff = readonly [number, number, number]
type Fit = {
  lo: number
  mid: number
  hi: number
  low: readonly [Coeff, Coeff, Coeff, Coeff]
  high: readonly [Coeff, Coeff, Coeff, Coeff]
}

/**
 * Pilkey polynomial fits to the Peterson charts, in the form used by Young and by
 * the public solid-mechanics notes that reprint them.
 * Kt = C1 + C2 x + C3 x² + C4 x³, x = 2h/D, Ci = a + b√(h/r) + c(h/r).
 */
const FITS = {
  shoulderBending: {
    lo: 0.1,
    mid: 2,
    hi: 20,
    low: [
      [0.947, 1.206, -0.131],
      [0.022, -3.405, 0.915],
      [0.869, 1.777, -0.555],
      [-0.81, 0.422, -0.26],
    ],
    high: [
      [1.232, 0.832, -0.008],
      [-3.813, 0.968, -0.26],
      [7.423, -4.868, 0.869],
      [-3.839, 3.07, -0.6],
    ],
  },
  shoulderTorsion: {
    lo: 0.25,
    mid: 4,
    hi: 4,
    low: [
      [0.905, 0.783, -0.075],
      [-0.437, -1.969, 0.553],
      [1.557, 1.073, -0.578],
      [-1.061, 0.171, 0.086],
    ],
    high: [
      [0.905, 0.783, -0.075],
      [-0.437, -1.969, 0.553],
      [1.557, 1.073, -0.578],
      [-1.061, 0.171, 0.086],
    ],
  },
  grooveBending: {
    lo: 0.25,
    mid: 2,
    hi: 50,
    low: [
      [0.594, 2.958, -0.52],
      [0.422, -10.545, 2.692],
      [0.501, 14.375, -4.486],
      [-0.613, -6.573, 2.177],
    ],
    high: [
      [0.965, 1.926, 0],
      [-2.773, -4.414, -0.017],
      [4.785, 4.681, 0.096],
      [-1.995, -2.241, -0.074],
    ],
  },
} satisfies Record<string, Fit>

function ktFit(fit: Fit, major: number, minor: number, radius: number): number {
  const dMajor = requireFinite('Major size', major)
  const dMinor = requireFinite('Minor size', minor)
  const r = requireFinite('Radius', radius)
  if (!(dMajor > dMinor) || !(dMinor > 0) || !(r > 0)) {
    throw new Error('Use a major size larger than the minor size, and a positive radius.')
  }
  const h = (dMajor - dMinor) / 2
  const q = h / r
  const x = (2 * h) / dMajor
  if (q < fit.lo || q > fit.hi) {
    throw new Error(`h/r = ${q.toFixed(2)} is outside this fit (${fit.lo} to ${fit.hi}).`)
  }
  const rows = q <= fit.mid ? fit.low : fit.high
  const c = rows.map(([a, b, coeff]) => a + b * Math.sqrt(q) + coeff * q)
  return c[0] + c[1] * x + c[2] * x ** 2 + c[3] * x ** 3
}

export function shoulderBendingKt(major: number, minor: number, radius: number): number {
  return ktFit(FITS.shoulderBending, major, minor, radius)
}

export function shoulderTorsionKts(major: number, minor: number, radius: number): number {
  return ktFit(FITS.shoulderTorsion, major, minor, radius)
}

export function grooveBendingKt(major: number, minor: number, radius: number): number {
  return ktFit(FITS.grooveBending, major, minor, radius)
}

/** Howland / Pilkey net-section factor. A vanishing hole returns Kirsch's 3. */
export function holeTensionKt(diameterOverWidth: number): number {
  const rho = requireFinite('d/w', diameterOverWidth)
  if (!(rho >= 0) || rho >= 1) throw new Error('d/w must be from 0 up to, but not including, 1.')
  return 3 - 3.14 * rho + 3.667 * rho ** 2 - 1.527 * rho ** 3
}

/** Inglis. `across` is the semi-axis perpendicular to the load, `along` is parallel to it. */
export function ellipticalHoleKt(across: number, along: number): number {
  const a = requireFinite('Semi-axis across the load', across)
  const b = requireFinite('Semi-axis along the load', along)
  if (!(a > 0) || !(b > 0)) throw new Error('Both semi-axes must be positive.')
  return 1 + 2 * (a / b)
}

/**
 * Typical Peterson chart readings for a standard keyseat. They are not a function of key size.
 * Confirm on the chart before a release calculation.
 */
export const KEYSEAT_KT = {
  endMilledBending: 2.14,
  sledRunnerBending: 1.79,
} as const

/**
 * Shigley Neuber constant for steel in bending or axial loading.
 * The polynomial is the US-customary form (√a in √in, Sut in ksi), converted to √mm.
 */
export function neuberRootMm(ultimatePa: number): number {
  const sut = requireFinite('Ultimate strength', ultimatePa)
  if (!(sut > 0)) throw new Error('Ultimate strength must be positive.')
  const ksi = sut / 6.894757e6
  const rootIn = 0.246 - 3.08e-3 * ksi + 1.51e-5 * ksi ** 2 - 2.67e-8 * ksi ** 3
  if (!(rootIn > 0)) throw new Error('The Neuber constant is outside the steel polynomial. Check the strength.')
  return rootIn * Math.sqrt(25.4)
}

export function fatigueNotch(kt: number, radiusM: number, ultimatePa: number): { q: number; kf: number } {
  const theoretical = requireFinite('Kt', kt)
  const radius = requireFinite('Notch radius', radiusM)
  if (!(theoretical >= 1)) throw new Error('Kt must be at least 1.')
  if (!(radius > 0)) throw new Error('Notch radius must be positive.')
  const root = neuberRootMm(ultimatePa)
  const q = 1 / (1 + root / Math.sqrt(radius * 1000))
  return { q, kf: 1 + q * (theoretical - 1) }
}
