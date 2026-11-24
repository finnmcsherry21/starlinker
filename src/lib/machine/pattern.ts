import { requireFinite } from '@/lib/validate'

export type BoltPoint = { x: number; y: number }

export type BoltForce = { x: number; y: number; fx: number; fy: number; magnitude: number }

/**
 * In-plane eccentric load on a bolt pattern.
 * Primary load is shared equally. Secondary load is M r / Σr² about the centroid.
 */
export function boltPattern(bolts: BoltPoint[], forceX: number, forceY: number, moment: number): {
  bolts: BoltForce[]
  max: number
  centroidX: number
  centroidY: number
} {
  if (bolts.length < 1) throw new Error('Add at least one bolt.')
  const fx = requireFinite('Force X', forceX)
  const fy = requireFinite('Force Y', forceY)
  const mz = requireFinite('Moment', moment)
  let cx = 0
  let cy = 0
  for (const bolt of bolts) {
    cx += requireFinite('Bolt x', bolt.x)
    cy += requireFinite('Bolt y', bolt.y)
  }
  cx /= bolts.length
  cy /= bolts.length
  let sumR2 = 0
  const placed = bolts.map((bolt) => {
    const x = bolt.x - cx
    const y = bolt.y - cy
    const r2 = x * x + y * y
    sumR2 += r2
    return { x: bolt.x, y: bolt.y, dx: x, dy: y, r2 }
  })
  if (mz !== 0 && sumR2 === 0) throw new Error('A moment needs bolts that are not all on the centroid.')
  const result = placed.map((bolt) => {
    const primaryX = fx / bolts.length
    const primaryY = fy / bolts.length
    const secondary = sumR2 === 0 ? 0 : mz / sumR2
    const sx = secondary * -bolt.dy
    const sy = secondary * bolt.dx
    const bx = primaryX + sx
    const by = primaryY + sy
    return { x: bolt.x, y: bolt.y, fx: bx, fy: by, magnitude: Math.hypot(bx, by) }
  })
  return {
    bolts: result,
    max: Math.max(...result.map((bolt) => bolt.magnitude)),
    centroidX: cx,
    centroidY: cy,
  }
}

/** Shop drill for about 75% thread. Nominal minus pitch. Charts often round to 0.1 mm. */
export function metricTapDrill(nominalM: number, pitchM: number): { exact: number; shop: number } {
  const nominal = requireFinite('Nominal diameter', nominalM)
  const pitch = requireFinite('Pitch', pitchM)
  if (!(nominal > pitch) || !(pitch > 0)) throw new Error('Pitch must be positive and smaller than the nominal diameter.')
  const exact = nominal - pitch
  const shopMm = Math.round(exact * 1000 * 10) / 10
  return { exact, shop: shopMm / 1000 }
}

export const UNC_TAP_DRILLS: { name: string; nominalIn: number; drillIn: number; drillName: string }[] = [
  { name: '1/4-20', nominalIn: 0.25, drillIn: 0.201, drillName: '#7' },
  { name: '5/16-18', nominalIn: 0.3125, drillIn: 0.257, drillName: 'F' },
  { name: '3/8-16', nominalIn: 0.375, drillIn: 0.3125, drillName: '5/16' },
  { name: '1/2-13', nominalIn: 0.5, drillIn: 0.4219, drillName: '27/64' },
]
