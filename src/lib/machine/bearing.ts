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

export function staticFactor(staticRating: number, staticLoad: number): number {
  const c0 = positive('Static load rating', staticRating)
  const p0 = positive('Static load', staticLoad)
  return c0 / p0
}
