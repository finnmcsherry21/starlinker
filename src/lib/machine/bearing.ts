import { requireFinite } from '@/lib/validate'

function positive(name: string, value: number) {
  const next = requireFinite(name, value)
  if (!(next > 0)) throw new Error(`${name} must be positive.`)
  return next
}

/** ISO 281 basic rating life in million revolutions. Ball p = 3, roller p = 10/3. */
export function ratingLifeMillion(dynamicLoad: number, equivalentLoad: number, exponent: number): number {
  const c = positive('Dynamic load rating', dynamicLoad)
  const p = positive('Equivalent load', equivalentLoad)
  const exp = positive('Life exponent', exponent)
  return (c / p) ** exp
}

export function lifeHours(millionRevolutions: number, rpm: number): number {
  const life = positive('Life', millionRevolutions)
  const speed = positive('Speed', rpm)
  return (life * 1e6) / (60 * speed)
}

/** ISO 14728. Ball basis is 50 km, roller basis is 100 km. */
export function linearLifeKm(dynamicLoad: number, equivalentLoad: number, exponent: number, basisKm: number): number {
  const basis = positive('Rating basis', basisKm)
  return ratingLifeMillion(dynamicLoad, equivalentLoad, exponent) * basis
}

export function loadForLife(dynamicLoad: number, millionRevolutions: number, exponent: number): number {
  const c = positive('Dynamic load rating', dynamicLoad)
  const life = positive('Life', millionRevolutions)
  const exp = positive('Life exponent', exponent)
  return c / life ** (1 / exp)
}

export function ratingForLife(equivalentLoad: number, millionRevolutions: number, exponent: number): number {
  const p = positive('Equivalent load', equivalentLoad)
  const life = positive('Life', millionRevolutions)
  const exp = positive('Life exponent', exponent)
  return p * life ** (1 / exp)
}

export type BlockLoadInput = {
  radial: number
  momentA: number
  momentB: number
  momentC: number
  blocks: number
  spanA: number
  spanB: number
  spanC: number
  blocksOnA: number
  blocksOnB: number
  blocksOnC: number
}

/**
 * First-pass equal-share load on the heaviest block.
 * A moment is split across the blocks named for that axis, over the span between them.
 * This is not the vendor's block-by-block statics.
 */
export function blockEquivalent(input: BlockLoadInput): number {
  const blocks = requireFinite('Block count', input.blocks, { min: 1, integer: true })
  const radial = Math.abs(requireFinite('Radial load', input.radial, { min: 0 }))
  const share = (moment: number, span: number, count: number, name: string) => {
    const m = Math.abs(requireFinite(name, moment, { min: 0 }))
    if (m === 0) return 0
    const length = requireFinite(`${name} span`, span)
    const n = requireFinite(`${name} blocks`, count, { min: 1, integer: true })
    if (!(length > 0)) throw new Error(`${name} span must be positive when that moment is present.`)
    return m / (n * length)
  }
  return (
    radial / blocks +
    share(input.momentA, input.spanA, input.blocksOnA, 'Moment A') +
    share(input.momentB, input.spanB, input.blocksOnB, 'Moment B') +
    share(input.momentC, input.spanC, input.blocksOnC, 'Moment C')
  )
}

/** Manufacturer 2 Weibull parameters used with Shigley Table 11-2. Rating life is 10^6 revolutions. */
export const MANUFACTURER_2 = { x0: 0.02, theta: 4.459, b: 1.483, exponent: 3, ratingRevolutions: 1e6 }

/**
 * Deep-groove 02-series ratings cited from Shigley Table 11-2 in the worked problems.
 * This is the handful of rows those problems name. It is not a vendor catalog.
 */
export const DEEP_GROOVE_02 = [
  { boreMm: 12, c10kN: 6.89 },
  { boreMm: 30, c10kN: 19.5 },
  { boreMm: 35, c10kN: 25.5 },
] as const

export function ratingLifeMultiple(hours: number, rpm: number, ratingRevolutions = MANUFACTURER_2.ratingRevolutions): number {
  const life = positive('Life', hours)
  const speed = positive('Speed', rpm)
  const basis = positive('Rating life', ratingRevolutions)
  return (60 * life * speed) / basis
}

/**
 * Catalog rating C10 for a desired life and reliability.
 * C10 = af*F * (xD / (x0 + (θ − x0) [ln(1/R)]^(1/b)))^(1/a). Shigley Eq. (11-9) style.
 */
export function requiredCatalogRating(input: {
  radialLoad: number
  applicationFactor: number
  lifeMultiple: number
  reliability: number
  exponent?: number
  weibull?: { x0: number; theta: number; b: number }
}): number {
  const load = positive('Radial load', input.radialLoad)
  const factor = positive('Application factor', input.applicationFactor)
  const multiple = positive('Life multiple', input.lifeMultiple)
  const reliability = requireFinite('Reliability', input.reliability)
  if (!(reliability > 0) || !(reliability < 1)) throw new Error('Reliability must be between 0 and 1.')
  const exponent = input.exponent ?? MANUFACTURER_2.exponent
  const weibull = input.weibull ?? MANUFACTURER_2
  if (!(exponent > 0) || !(weibull.b > 0)) throw new Error('The life exponent and Weibull shape must be positive.')
  const design = load * factor
  const denominator = weibull.x0 + (weibull.theta - weibull.x0) * Math.log(1 / reliability) ** (1 / weibull.b)
  if (!(denominator > 0)) throw new Error('The Weibull denominator must be positive.')
  return design * (multiple / denominator) ** (1 / exponent)
}

/** Reliability at a desired life multiple once a catalog rating has been chosen. */
export function reliabilityInService(input: {
  catalogRating: number
  radialLoad: number
  applicationFactor: number
  lifeMultiple: number
  exponent?: number
  weibull?: { x0: number; theta: number; b: number }
}): number {
  const catalog = positive('Catalog rating', input.catalogRating)
  const design = positive('Radial load', input.radialLoad) * positive('Application factor', input.applicationFactor)
  const multiple = positive('Life multiple', input.lifeMultiple)
  const exponent = input.exponent ?? MANUFACTURER_2.exponent
  const weibull = input.weibull ?? MANUFACTURER_2
  const x = multiple * (design / catalog) ** exponent
  const ratio = (x - weibull.x0) / (weibull.theta - weibull.x0)
  if (ratio <= 0) return 1
  return Math.exp(-(ratio ** weibull.b))
}

/** Smallest table row whose C10 meets the required rating. */
export function selectCatalogBearing(requiredKilonewtons: number, table: readonly { boreMm: number; c10kN: number }[] = DEEP_GROOVE_02) {
  const required = positive('Required rating', requiredKilonewtons)
  const choices = [...table].sort((a, b) => a.c10kN - b.c10kN)
  return choices.find((row) => row.c10kN + 1e-9 >= required) ?? null
}

export function staticFactor(staticRating: number, staticLoad: number): number {
  const c0 = positive('Static load rating', staticRating)
  const p0 = positive('Static load', staticLoad)
  return c0 / p0
}
