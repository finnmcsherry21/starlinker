import { requireFinite } from '@/lib/validate'

export type SurfaceFinish = 'ground' | 'machined' | 'cold-drawn' | 'hot-rolled' | 'as-forged'
export type Reliability = '50' | '90' | '95' | '99' | '99.9' | '99.99'
export type FatigueCriterion = 'goodman' | 'gerber' | 'asme-elliptic'

/** Shigley Table 6-2, SI. Sut is in MPa. Machined and cold-drawn share one row. */
const SURFACE: Record<SurfaceFinish, { a: number; b: number }> = {
  ground: { a: 1.58, b: -0.085 },
  machined: { a: 4.51, b: -0.265 },
  'cold-drawn': { a: 4.51, b: -0.265 },
  'hot-rolled': { a: 57.7, b: -0.718 },
  'as-forged': { a: 272, b: -0.995 },
}

/** Shigley load factor kc. Combined distortion-energy uses 1. */
const LOAD_FACTOR = { bending: 1, axial: 0.85, torsion: 0.59, combined: 1 } as const
export type MarinLoad = keyof typeof LOAD_FACTOR

const RELIABILITY: Record<Reliability, number> = {
  '50': 1,
  '90': 0.897,
  '95': 0.868,
  '99': 0.814,
  '99.9': 0.753,
  '99.99': 0.702,
}

export type ShaftInput = {
  diameter: number
  momentAlt: number
  momentMean: number
  torqueAlt: number
  torqueMean: number
  ultimate: number
  yield: number
  surface: SurfaceFinish
  reliability: Reliability
  kf: number
  kfs: number
  /** Bending, axial, torsion, or combined von Mises. Combined keeps kc = 1. */
  load?: MarinLoad
  /** Metal temperature, °C. Room temperature keeps kd = 1. */
  temperatureC?: number
  /** Marin miscellaneous factor. Notch Kf and Kfs are separate. */
  kMisc?: number
}

export type ShaftResult = {
  se: number
  sePrime: number
  ka: number
  kb: number
  kc: number
  kd: number
  ke: number
  kMisc: number
  sigmaAlt: number
  sigmaMean: number
  goodman: number
  gerber: number
  asme: number
  yieldFactor: number
}

function nonNegative(name: string, value: number) {
  return requireFinite(name, value, { min: 0 })
}

/**
 * Marin size factor. Axial loading uses kb = 1.
 * Rotating bending and torsion: kb = 1 below 2.79 mm, 1.24 d^−0.107 from 2.79 to 51 mm,
 * and 1.51 d^−0.157 from 51 to 254 mm. d is in millimetres inside the powers. Shigley Table 6-2 ranges.
 */
export function sizeFactor(diameterM: number, load: MarinLoad = 'bending'): number {
  if (load === 'axial') return 1
  const dMm = requireFinite('Diameter', diameterM) * 1000
  if (!(dMm > 0)) throw new Error('Diameter must be positive.')
  if (dMm < 2.79) return 1
  if (dMm <= 51) return 1.24 * dMm ** -0.107
  if (dMm <= 254) return 1.51 * dMm ** -0.157
  throw new Error('Diameter is above the Marin size-factor range of 254 mm.')
}

/** Shigley temperature factor. The polynomial is in °F and is about 1 at room temperature. */
export function temperatureFactor(celsius = 20): number {
  const c = requireFinite('Temperature', celsius)
  const fahrenheit = (c * 9) / 5 + 32
  if (fahrenheit <= 70) return 1
  const t = fahrenheit
  return 0.975 + 0.432e-3 * t - 0.115e-5 * t ** 2 + 0.104e-8 * t ** 3 - 0.595e-12 * t ** 4
}

export function loadFactor(load: MarinLoad = 'combined'): number {
  return LOAD_FACTOR[load]
}

export function endurancePrime(ultimate: number): number {
  const sut = requireFinite('Ultimate strength', ultimate)
  if (!(sut > 0)) throw new Error('Ultimate strength must be positive.')
  const sutMpa = sut / 1e6
  return (sutMpa <= 1400 ? 0.5 * sutMpa : 700) * 1e6
}

function vonMises(normal: number, shear: number) {
  return Math.sqrt(normal ** 2 + 3 * shear ** 2)
}

function factor(name: string, value: number) {
  const next = requireFinite(name, value)
  if (!(next >= 1)) throw new Error(`${name} must be at least 1.`)
  return next
}

/**
 * Rotating shaft, distortion-energy alternating and midrange stresses.
 * Kf and Kfs multiply both the alternating and the midrange components.
 * Se' is the steel rotating-bending estimate. kc = 1 because von Mises already combines the loads.
 */
export function shaftFatigue(input: ShaftInput): ShaftResult {
  const d = requireFinite('Diameter', input.diameter)
  if (!(d > 0)) throw new Error('Diameter must be positive.')
  const ma = nonNegative('Alternating moment', input.momentAlt)
  const mm = nonNegative('Midrange moment', input.momentMean)
  const ta = nonNegative('Alternating torque', input.torqueAlt)
  const tm = nonNegative('Midrange torque', input.torqueMean)
  const sut = requireFinite('Ultimate strength', input.ultimate)
  const sy = requireFinite('Yield strength', input.yield)
  if (!(sut > 0) || !(sy > 0)) throw new Error('Strength must be positive.')
  const kf = factor('Kf', input.kf)
  const kfs = factor('Kfs', input.kfs)
  const sutMpa = sut / 1e6
  const surface = SURFACE[input.surface]
  const load = input.load ?? 'combined'
  const ka = surface.a * sutMpa ** surface.b
  const kb = sizeFactor(d, load === 'combined' ? 'bending' : load)
  const kc = loadFactor(load)
  const kd = temperatureFactor(input.temperatureC ?? 20)
  const ke = RELIABILITY[input.reliability]
  const kMisc = input.kMisc == null ? 1 : requireFinite('Miscellaneous factor', input.kMisc)
  if (!(kMisc > 0)) throw new Error('The miscellaneous factor must be positive.')
  const sePrime = endurancePrime(sut)
  const se = ka * kb * kc * kd * ke * kMisc * sePrime
  const section = Math.PI * d ** 3
  const sigmaA = kf * ((32 * ma) / section)
  const sigmaM = kf * ((32 * mm) / section)
  const tauA = kfs * ((16 * ta) / section)
  const tauM = kfs * ((16 * tm) / section)
  const sigmaAlt = vonMises(sigmaA, tauA)
  const sigmaMean = vonMises(sigmaM, tauM)
  return {
    se,
    sePrime,
    ka,
    kb,
    kc,
    kd,
    ke,
    kMisc,
    sigmaAlt,
    sigmaMean,
    goodman: intercept(sigmaAlt, sigmaMean, se, sut),
    gerber: gerberFactor(sigmaAlt, sigmaMean, se, sut),
    asme: ellipticFactor(sigmaAlt, sigmaMean, se, sy),
    yieldFactor: sigmaAlt + sigmaMean === 0 ? Number.POSITIVE_INFINITY : sy / (sigmaAlt + sigmaMean),
  }
}

function intercept(alternating: number, midrange: number, se: number, sut: number): number {
  if (alternating === 0 && midrange === 0) return Number.POSITIVE_INFINITY
  const sum = alternating / se + midrange / sut
  if (!(sum > 0)) return Number.POSITIVE_INFINITY
  return 1 / sum
}

function gerberFactor(alternating: number, midrange: number, se: number, sut: number): number {
  if (alternating === 0 && midrange === 0) return Number.POSITIVE_INFINITY
  if (alternating === 0) return sut / midrange
  if (midrange === 0) return se / alternating
  const relative = (2 * midrange * se) / (sut * alternating)
  return 0.5 * (sut / midrange) ** 2 * (alternating / se) * (-1 + Math.sqrt(1 + relative ** 2))
}

function ellipticFactor(alternating: number, midrange: number, se: number, sy: number): number {
  if (alternating === 0 && midrange === 0) return Number.POSITIVE_INFINITY
  const sum = (alternating / se) ** 2 + (midrange / sy) ** 2
  return 1 / Math.sqrt(sum)
}

export function solveShaftDiameter(
  input: Omit<ShaftInput, 'diameter'>,
  criterion: FatigueCriterion,
  target: number,
): number {
  const goal = requireFinite('Target factor', target)
  if (!(goal > 0)) throw new Error('Target factor must be positive.')
  const value = (diameter: number) => {
    const result = shaftFatigue({ ...input, diameter })
    if (criterion === 'goodman') return result.goodman
    if (criterion === 'gerber') return result.gerber
    return result.asme
  }
  let lo = 0.0028
  let hi = 0.254
  if (value(hi) < goal) throw new Error('Even a 254 mm shaft misses the target. Reduce the load or raise the strength.')
  if (value(lo) >= goal) return lo
  for (let step = 0; step < 50; step += 1) {
    const mid = (lo + hi) / 2
    if (value(mid) >= goal) hi = mid
    else lo = mid
  }
  return hi
}

export type MarinIteration = { guessM: number; kb: number; se: number; nextM: number }

/**
 * DE-Goodman diameter with Marin Se. kb depends on the diameter, so each pass
 * recomputes Se and Eq. (7-8) until the diameter stops moving.
 */
export function iterateDeGoodmanDiameter(
  input: Omit<ShaftInput, 'diameter'> & { factor: number },
  guessM = 0.025,
): { diameter: number; iterations: MarinIteration[] } {
  const factorOfSafety = requireFinite('Target factor', input.factor)
  if (!(factorOfSafety > 0)) throw new Error('Target factor must be positive.')
  let guess = requireFinite('Guess', guessM)
  if (!(guess > 0)) throw new Error('The diameter guess must be positive.')
  const iterations: MarinIteration[] = []
  for (let step = 0; step < 12; step += 1) {
    const fatigue = shaftFatigue({ ...input, diameter: guess })
    const next = deGoodmanDiameter({
      momentAlt: input.momentAlt,
      momentMean: input.momentMean,
      torqueAlt: input.torqueAlt,
      torqueMean: input.torqueMean,
      kf: input.kf,
      kfs: input.kfs,
      endurance: fatigue.se,
      ultimate: input.ultimate,
      factor: factorOfSafety,
    })
    iterations.push({ guessM: guess, kb: fatigue.kb, se: fatigue.se, nextM: next })
    if (Math.abs(next - guess) < 1e-5) return { diameter: next, iterations }
    guess = next
  }
  return { diameter: guess, iterations }
}

export type DeGoodmanInput = {
  momentAlt: number
  momentMean: number
  torqueAlt: number
  torqueMean: number
  kf: number
  kfs: number
  /** Fully corrected endurance, given. The preliminary estimate does not recompute Marin factors. */
  endurance: number
  ultimate: number
}

/**
 * Shigley DE-Goodman first estimate.
 * A = √[4(Kf Ma)² + 3(Kfs Ta)²], B = √[4(Kf Mm)² + 3(Kfs Tm)²].
 * 1/n = 16/(π d³) (A/Se + B/Sut).
 */
export function deGoodmanFactor(input: DeGoodmanInput & { diameter: number }): number {
  const loads = deGoodmanLoads(input)
  const d = requireFinite('Diameter', input.diameter)
  if (!(d > 0)) throw new Error('Diameter must be positive.')
  const sum = loads.alternating / loads.endurance + loads.midrange / loads.ultimate
  if (sum === 0) return Number.POSITIVE_INFINITY
  return 1 / ((16 / (Math.PI * d ** 3)) * sum)
}

/** Minimum diameter for a DE-Goodman factor. Se is an input, so the size factor is not iterated. */
export function deGoodmanDiameter(input: DeGoodmanInput & { factor: number }): number {
  const loads = deGoodmanLoads(input)
  const n = requireFinite('Factor of safety', input.factor)
  if (!(n > 0)) throw new Error('Factor of safety must be positive.')
  const sum = loads.alternating / loads.endurance + loads.midrange / loads.ultimate
  if (!(sum > 0)) throw new Error('The alternating and midrange loads are both zero.')
  return ((16 * n * sum) / Math.PI) ** (1 / 3)
}

function deGoodmanLoads(input: DeGoodmanInput) {
  const momentAlt = nonNegative('Alternating moment', input.momentAlt)
  const momentMean = nonNegative('Midrange moment', input.momentMean)
  const torqueAlt = nonNegative('Alternating torque', input.torqueAlt)
  const torqueMean = nonNegative('Midrange torque', input.torqueMean)
  const kf = requireFinite('Kf', input.kf)
  const kfs = requireFinite('Kfs', input.kfs)
  const endurance = requireFinite('Endurance', input.endurance)
  const ultimate = requireFinite('Ultimate strength', input.ultimate)
  if (!(kf > 0) || !(kfs > 0)) throw new Error('Kf and Kfs must be positive.')
  if (!(endurance > 0) || !(ultimate > 0)) throw new Error('Endurance and ultimate strength must be positive.')
  return {
    alternating: Math.sqrt(4 * (kf * momentAlt) ** 2 + 3 * (kfs * torqueAlt) ** 2),
    midrange: Math.sqrt(4 * (kf * momentMean) ** 2 + 3 * (kfs * torqueMean) ** 2),
    endurance,
    ultimate,
  }
}

/** Square key. Shear uses the full key width. Bearing uses half the height in the shaft. */
export function keyStress(torque: number, diameter: number, width: number, height: number, length: number): {
  shear: number
  bearing: number
} {
  const t = nonNegative('Torque', torque)
  const d = requireFinite('Shaft diameter', diameter)
  const w = requireFinite('Key width', width)
  const h = requireFinite('Key height', height)
  const l = requireFinite('Key length', length)
  if (!(d > 0) || !(w > 0) || !(h > 0) || !(l > 0)) throw new Error('Shaft and key sizes must be positive.')
  return {
    shear: (2 * t) / (d * w * l),
    bearing: (4 * t) / (d * h * l),
  }
}
