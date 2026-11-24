import { requireFinite } from '@/lib/validate'

/** ISO 286 size step, over `over` mm up to `upTo` mm. Deviations are micrometres. */
type Band = {
  over: number
  upTo: number
  it6: number
  it7: number
  it8: number
  it9: number
  /** Shaft upper deviation for f and g. Negative. h is always 0. */
  esF: number
  esG: number
  /** Shaft lower deviation for k, grades 6 and 7. */
  eiK: number
  /** Shaft lower deviation for p. Null on the smallest step, where p is not offered. */
  eiP: number | null
}

/**
 * ISO 286-1 rounded IT grades and fundamental deviations for the everyday shaft letters.
 * The numbers are the standard table, not a fresh rounding of the tolerance-unit formula.
 */
const BANDS: Band[] = [
  { over: 0, upTo: 3, it6: 6, it7: 10, it8: 14, it9: 25, esF: -6, esG: -2, eiK: 0, eiP: null },
  { over: 3, upTo: 6, it6: 8, it7: 12, it8: 18, it9: 30, esF: -10, esG: -4, eiK: 1, eiP: 12 },
  { over: 6, upTo: 10, it6: 9, it7: 15, it8: 22, it9: 36, esF: -13, esG: -5, eiK: 1, eiP: 15 },
  { over: 10, upTo: 18, it6: 11, it7: 18, it8: 27, it9: 43, esF: -16, esG: -6, eiK: 1, eiP: 18 },
  { over: 18, upTo: 30, it6: 13, it7: 21, it8: 33, it9: 52, esF: -20, esG: -7, eiK: 2, eiP: 22 },
  { over: 30, upTo: 50, it6: 16, it7: 25, it8: 39, it9: 62, esF: -25, esG: -9, eiK: 2, eiP: 26 },
  { over: 50, upTo: 80, it6: 19, it7: 30, it8: 46, it9: 74, esF: -30, esG: -10, eiK: 2, eiP: 32 },
  { over: 80, upTo: 120, it6: 22, it7: 35, it8: 54, it9: 87, esF: -36, esG: -12, eiK: 3, eiP: 37 },
  { over: 120, upTo: 180, it6: 25, it7: 40, it8: 63, it9: 100, esF: -43, esG: -14, eiK: 3, eiP: 43 },
  { over: 180, upTo: 250, it6: 29, it7: 46, it8: 72, it9: 115, esF: -50, esG: -15, eiK: 4, eiP: 50 },
  { over: 250, upTo: 315, it6: 32, it7: 52, it8: 81, it9: 130, esF: -56, esG: -17, eiK: 4, eiP: 56 },
  { over: 315, upTo: 400, it6: 36, it7: 57, it8: 89, it9: 140, esF: -62, esG: -18, eiK: 4, eiP: 62 },
  { over: 400, upTo: 500, it6: 40, it7: 63, it8: 97, it9: 155, esF: -68, esG: -20, eiK: 5, eiP: 68 },
]

export type ItGrade = 6 | 7 | 8 | 9
export type ShaftLetter = 'f' | 'g' | 'h' | 'k' | 'p'

export type LimitPair = { upperMm: number; lowerMm: number; upperUm: number; lowerUm: number }

export type FitResult = {
  nominalMm: number
  hole: LimitPair
  shaft: LimitPair
  minClearanceMm: number
  maxClearanceMm: number
  kind: 'clearance' | 'transition' | 'interference'
  itHoleUm: number
  itShaftUm: number
}

function bandFor(nominalMm: number): Band {
  const band = BANDS.find((entry) => nominalMm > entry.over && nominalMm <= entry.upTo)
  if (!band) throw new Error('Nominal size must be above 0 mm and at most 500 mm for this table.')
  return band
}

export function itToleranceUm(nominalMm: number, grade: ItGrade): number {
  requireFinite('Nominal size', nominalMm, { min: 0 })
  const band = bandFor(nominalMm)
  if (grade === 6) return band.it6
  if (grade === 7) return band.it7
  if (grade === 8) return band.it8
  return band.it9
}

function shaftDeviationsUm(nominalMm: number, letter: ShaftLetter, grade: ItGrade): { es: number; ei: number } {
  const band = bandFor(nominalMm)
  const it = itToleranceUm(nominalMm, grade)
  if (letter === 'h') return { es: 0, ei: -it }
  if (letter === 'f' || letter === 'g') {
    const es = letter === 'f' ? band.esF : band.esG
    return { es, ei: es - it }
  }
  if (letter === 'k') {
    const ei = grade <= 7 ? band.eiK : 0
    return { ei, es: ei + it }
  }
  if (band.eiP == null) throw new Error('The p deviation is not in this table below 3 mm.')
  return { ei: band.eiP, es: band.eiP + it }
}

function pair(nominalMm: number, upperUm: number, lowerUm: number): LimitPair {
  return {
    upperUm,
    lowerUm,
    upperMm: nominalMm + upperUm / 1000,
    lowerMm: nominalMm + lowerUm / 1000,
  }
}

/** Hole basis H, plus a shaft letter. Clearance is hole minus shaft. */
export function isoFit(nominalMm: number, holeGrade: ItGrade, shaftLetter: ShaftLetter, shaftGrade: ItGrade): FitResult {
  requireFinite('Nominal size', nominalMm, { min: 0 })
  const itHole = itToleranceUm(nominalMm, holeGrade)
  const shaft = shaftDeviationsUm(nominalMm, shaftLetter, shaftGrade)
  const hole = pair(nominalMm, itHole, 0)
  const shaftLimits = pair(nominalMm, shaft.es, shaft.ei)
  const minClearanceMm = hole.lowerMm - shaftLimits.upperMm
  const maxClearanceMm = hole.upperMm - shaftLimits.lowerMm
  const kind = minClearanceMm >= -1e-12 ? 'clearance' : maxClearanceMm <= 1e-12 ? 'interference' : 'transition'
  return {
    nominalMm,
    hole,
    shaft: shaftLimits,
    minClearanceMm,
    maxClearanceMm,
    kind,
    itHoleUm: itHole,
    itShaftUm: itToleranceUm(nominalMm, shaftGrade),
  }
}

type GeneralClass = 'f' | 'm' | 'c'

const GENERAL: Record<GeneralClass, { over: number; upTo: number; plusMinus: number }[]> = {
  f: [
    { over: 0, upTo: 3, plusMinus: 0.05 },
    { over: 3, upTo: 6, plusMinus: 0.05 },
    { over: 6, upTo: 30, plusMinus: 0.1 },
    { over: 30, upTo: 120, plusMinus: 0.15 },
    { over: 120, upTo: 400, plusMinus: 0.2 },
    { over: 400, upTo: 1000, plusMinus: 0.3 },
    { over: 1000, upTo: 2000, plusMinus: 0.5 },
    { over: 2000, upTo: 4000, plusMinus: 0.8 },
  ],
  m: [
    { over: 0, upTo: 3, plusMinus: 0.1 },
    { over: 3, upTo: 6, plusMinus: 0.1 },
    { over: 6, upTo: 30, plusMinus: 0.2 },
    { over: 30, upTo: 120, plusMinus: 0.3 },
    { over: 120, upTo: 400, plusMinus: 0.5 },
    { over: 400, upTo: 1000, plusMinus: 0.8 },
    { over: 1000, upTo: 2000, plusMinus: 1.2 },
    { over: 2000, upTo: 4000, plusMinus: 2 },
  ],
  c: [
    { over: 0, upTo: 3, plusMinus: 0.2 },
    { over: 3, upTo: 6, plusMinus: 0.3 },
    { over: 6, upTo: 30, plusMinus: 0.5 },
    { over: 30, upTo: 120, plusMinus: 0.8 },
    { over: 120, upTo: 400, plusMinus: 1.2 },
    { over: 400, upTo: 1000, plusMinus: 2 },
    { over: 1000, upTo: 2000, plusMinus: 3 },
    { over: 2000, upTo: 4000, plusMinus: 4 },
  ],
}

/** ISO 2768-1 linear dimensions only. Fine, medium, or coarse. */
export function generalToleranceMm(lengthMm: number, klass: GeneralClass): number {
  requireFinite('Length', lengthMm, { min: 0 })
  const row = GENERAL[klass].find((entry) => lengthMm > entry.over && lengthMm <= entry.upTo)
  if (!row) throw new Error('Length must be above 0 mm and at most 4000 mm.')
  return row.plusMinus
}
