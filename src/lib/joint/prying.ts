import { sig } from '@/lib/format'
import { parseToSi, type Dimension } from '@/lib/units'

/**
 * Tee or angle flange prying, AISC Manual Part 9 (LRFD form).
 * Screening only: φ is the plate-bending factor, not a building-code stamp.
 * Slip-critical shear stays on the friction check. Prying adds tension.
 */

export type TeePrying = {
  edgePrime: number
  stemPrime: number
  rho: number
  delta: number
  /** Flange thickness that develops the bolt with no prying. */
  criticalThickness: number
  /** AISC α′. Above 1, the flange cannot develop the bolt. Below 0, prying is gone. */
  alpha: number
  /** Available applied tension / bolt tension before prying. */
  q: number
  /** Applied tension the flange can deliver, per bolt. */
  available: number
  /** Extra bolt tension at that limit. Zero when the flange is thick enough. */
  prying: number
}

export function teePrying(input: {
  /** Bolt centerline to the edge of the fitting. */
  edge: number
  /** Bolt centerline to the face of the stem or web. */
  stem: number
  boltDiameter: number
  holeDiameter: number
  /** Tributary length per bolt (pitch, or the yield-line length). */
  pitch: number
  thickness: number
  /** Ultimate strength of the fitting. */
  ultimate: number
  /** Available bolt tension before prying. AISC calls this Bc. */
  boltTension: number
  /** Plate-bending resistance factor. AISC LRFD uses 0.90. */
  phi: number
}): TeePrying {
  const edge = positive('Edge distance', input.edge)
  const stem = positive('Stem distance', input.stem)
  const bolt = positive('Bolt diameter', input.boltDiameter)
  const hole = positive('Hole diameter', input.holeDiameter)
  const pitch = positive('Tributary length', input.pitch)
  const thickness = positive('Flange thickness', input.thickness)
  const ultimate = positive('Fitting ultimate', input.ultimate)
  const boltTension = positive('Bolt tension', input.boltTension)
  const phi = positive('Plate factor', input.phi)
  if (phi > 1) throw new Error('The plate factor φ cannot be above 1.')
  const edgePrime = Math.min(edge + bolt / 2, 1.25 * stem + bolt / 2)
  const stemPrime = stem - bolt / 2
  if (!(stemPrime > 0)) throw new Error('The stem distance has to clear half the bolt diameter.')
  if (!(edgePrime > 0)) throw new Error('The edge distance has to leave a positive a′.')
  const rho = stemPrime / edgePrime
  const delta = 1 - hole / pitch
  if (!(delta > 0)) throw new Error('The hole is wider than the tributary length, so δ is not positive.')
  const criticalThickness = Math.sqrt((4 * boltTension * stemPrime) / (phi * pitch * ultimate))
  const alpha = (((criticalThickness / thickness) ** 2) - 1) / (delta * (1 + rho))
  let q: number
  if (alpha < 0) q = 1
  else if (alpha <= 1) q = (thickness / criticalThickness) ** 2 * (1 + delta * alpha)
  else q = (thickness / criticalThickness) ** 2 * (1 + delta)
  const available = boltTension * q
  const prying = alpha < 0 ? 0 : boltTension - available
  return { edgePrime, stemPrime, rho, delta, criticalThickness, alpha, q, available, prying }
}

/** Lines for the project report and its print/PDF. Empty when flange prying is off. */
export function pryingReportLines(inputs: Record<string, string>): string[] {
  if (inputs['use:tee'] !== 'yes') return []
  try {
    const num = (key: string, dimension: Dimension) => parseToSi(inputs[key] ?? '', dimension).si
    const boltTension = num('teeBoltTension', 'force')
    const ultimate = num('teeFu', 'pressure')
    const pitch = num('teePitch', 'length')
    const phi = num('teePhi', 'dimensionless')
    const result = teePrying({
      edge: num('teeEdge', 'length'),
      stem: num('teeStem', 'length'),
      boltDiameter: num('teeBolt', 'length'),
      holeDiameter: num('teeHole', 'length'),
      pitch,
      thickness: num('teeThick', 'length'),
      ultimate,
      boltTension,
      phi,
    })
    return [
      `No-prying thickness t_c = sqrt(4 × ${sig(boltTension, 4)} N × ${sig(result.stemPrime, 4)} m / (${sig(phi, 4)} × ${sig(pitch, 4)} m × ${sig(ultimate, 4)} Pa)) = ${sig(result.criticalThickness * 1000, 4)} mm.`,
      `Prying factor Q = ${sig(result.q, 4)}. α′ = ${sig(result.alpha, 4)}.`,
      `Available tension with prying T_c = B_c × Q = ${sig(boltTension, 4)} N × ${sig(result.q, 4)} = ${sig(result.available, 4)} N.`,
      `Prying force at that limit = ${sig(result.prying, 4)} N.`,
    ]
  } catch (error) {
    return [`Flange prying: ${error instanceof Error ? error.message : 'incomplete'}`]
  }
}

function positive(name: string, value: number): number {
  if (!(value > 0) || !Number.isFinite(value)) throw new Error(`${name} must be positive.`)
  return value
}
