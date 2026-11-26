/**
 * Non-blocking layout checks for a bolted pattern.
 * Edge and spacing follow the usual Shigley / Machinery's Handbook guidance:
 * center-to-edge at least 1.5d and preferably 2d, centers at least 2.5d and preferably 3d.
 * Socket clearance uses 1.5 times the ISO 272 (metric) or ASME B18.2.2 (inch) width across flats.
 * Engagement: Shigley's rule of thumb is about 1d in steel and about 2d in aluminum.
 */

export type EngagementFamily = 'steel' | 'aluminum' | 'cast-iron' | 'other'

const METRIC_ACROSS_FLATS_MM: Record<number, number> = {
  3: 5.5,
  4: 7,
  5: 8,
  6: 10,
  8: 13,
  10: 16,
  12: 18,
  14: 21,
  16: 24,
  20: 30,
  24: 36,
}

/** Width across flats, inches, ASME B18.2.2 hex nuts for the common UNC/UNF sizes. */
const INCH_ACROSS_FLATS_IN: Record<string, number> = {
  '1/4-20': 7 / 16,
  '1/4-28': 7 / 16,
  '5/16-18': 1 / 2,
  '5/16-24': 1 / 2,
  '3/8-16': 9 / 16,
  '3/8-24': 9 / 16,
  '1/2-13': 3 / 4,
  '1/2-20': 3 / 4,
  '5/8-11': 15 / 16,
  '5/8-18': 15 / 16,
  '3/4-10': 1.125,
  '3/4-16': 1.125,
}

export function acrossFlatsMeters(threadId: string, nominalM: number): number | null {
  if (threadId.startsWith('m') || threadId.includes('x')) {
    const nominalMm = Math.round(nominalM * 1000)
    const mm = METRIC_ACROSS_FLATS_MM[nominalMm]
    return mm == null ? null : mm / 1000
  }
  const inches = INCH_ACROSS_FLATS_IN[threadId]
  return inches == null ? null : inches * 0.0254
}

/** Clearance circle for a 6-point socket or a hex key swing. 1.5 times the nut across flats. */
export function socketClearanceMeters(threadId: string, nominalM: number): number | null {
  const flats = acrossFlatsMeters(threadId, nominalM)
  return flats == null ? null : 1.5 * flats
}

export function engagementRule(family: EngagementFamily, diameter: number): { minimum: number; preferred: number; cite: string } {
  if (!(diameter > 0)) throw new Error('Diameter must be positive.')
  if (family === 'steel') {
    return { minimum: diameter, preferred: 1.5 * diameter, cite: 'Shigley rule of thumb: about one diameter in steel.' }
  }
  if (family === 'aluminum') {
    return { minimum: 1.5 * diameter, preferred: 2 * diameter, cite: 'Shigley rule of thumb: about two diameters in aluminum. 1.5d is the short end of that guidance.' }
  }
  if (family === 'cast-iron') {
    return { minimum: 1.5 * diameter, preferred: 1.5 * diameter, cite: 'Machinery\'s Handbook practice: cast iron needs more engagement than steel, about 1.5d.' }
  }
  return { minimum: 2 * diameter, preferred: 2.5 * diameter, cite: 'Softer internal threads need a longer engagement than steel. Confirm the material.' }
}

export function jointDfm(input: {
  bolts: { id: string; x: number; y: number }[]
  diameter: number
  threadId: string
  engagement: number
  family: EngagementFamily
  plateWidth?: number | null
  plateHeight?: number | null
}): string[] {
  const d = input.diameter
  if (!(d > 0)) throw new Error('Diameter must be positive.')
  const warnings: string[] = []
  let closest = Number.POSITIVE_INFINITY
  let pair = ''
  for (let i = 0; i < input.bolts.length; i += 1) {
    for (let j = i + 1; j < input.bolts.length; j += 1) {
      const a = input.bolts[i]
      const b = input.bolts[j]
      if (!a || !b) continue
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (distance < closest) {
        closest = distance
        pair = `${a.id} and ${b.id}`
      }
    }
  }
  if (Number.isFinite(closest)) {
    if (closest < 2.5 * d) {
      warnings.push(`DFM spacing: ${pair} are ${(closest * 1000).toFixed(1)} mm apart, under 2.5d (${(2.5 * d * 1000).toFixed(1)} mm). Shigley and Machinery's Handbook put the minimum center distance near 2.5d to 3d.`)
    } else if (closest < 3 * d) {
      warnings.push(`DFM spacing: ${pair} are ${(closest * 1000).toFixed(1)} mm apart, under the preferred 3d (${(3 * d * 1000).toFixed(1)} mm).`)
    }
  }
  const socket = socketClearanceMeters(input.threadId, d)
  if (socket != null && Number.isFinite(closest) && closest < socket) {
    warnings.push(`DFM wrench: ${pair} are closer than the ${(socket * 1000).toFixed(1)} mm socket clearance (1.5 times the ISO 272 or ASME B18.2.2 width across flats). A socket or hex key may not seat.`)
  }
  if (input.plateWidth != null && input.plateHeight != null) {
    const halfW = input.plateWidth / 2
    const halfH = input.plateHeight / 2
    for (const bolt of input.bolts) {
      const edge = Math.min(halfW - Math.abs(bolt.x), halfH - Math.abs(bolt.y))
      if (edge < 1.5 * d) {
        warnings.push(`DFM edge: ${bolt.id} is ${(edge * 1000).toFixed(1)} mm from the plate edge, under 1.5d (${(1.5 * d * 1000).toFixed(1)} mm). Shigley recommends at least 1.5d from the center to the edge, and 2d is preferred.`)
      } else if (edge < 2 * d) {
        warnings.push(`DFM edge: ${bolt.id} is ${(edge * 1000).toFixed(1)} mm from the plate edge. That clears 1.5d and is under the preferred 2d (${(2 * d * 1000).toFixed(1)} mm).`)
      }
    }
  }
  const rule = engagementRule(input.family, d)
  if (input.engagement + 1e-9 < rule.minimum) {
    warnings.push(`DFM engagement: ${(input.engagement * 1000).toFixed(1)} mm is under ${(rule.minimum * 1000).toFixed(1)} mm. ${rule.cite}`)
  } else if (input.engagement + 1e-9 < rule.preferred) {
    warnings.push(`DFM engagement: ${(input.engagement * 1000).toFixed(1)} mm clears the minimum and is under the preferred ${(rule.preferred * 1000).toFixed(1)} mm. ${rule.cite}`)
  }
  return warnings
}
