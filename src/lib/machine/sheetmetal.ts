/**
 * Sheet-metal screening data and bend geometry.
 * Strengths are typical published values for the named temper. The cert governs.
 * The K curve is an air-bend screening curve, not a press-brake calibration.
 */

export type SheetFamily = 'aluminum' | 'steel' | 'stainless' | 'copper' | 'titanium'

export type SheetMaterial = {
  id: string
  name: string
  family: SheetFamily
  yieldMPa: number
  utsMPa: number
  density: number
  /** Added to the R/T screening K, then clamped. */
  kBias: number
  /** Minimum inside radius as a multiple of thickness, across the grain, for this temper. */
  minRadiusOverT: number
  bendNote: string
  weld: string
  finish: string
  use: string
}

export const SHEET_MATERIALS: SheetMaterial[] = [
  { id: '5052-h32', name: 'Aluminum 5052-H32', family: 'aluminum', yieldMPa: 193, utsMPa: 228, density: 2680, kBias: 0.02, minRadiusOverT: 1, bendNote: 'The usual formed-sheet alloy. About 1×T across the grain. With the grain, open it toward 1.5×T.', weld: 'Good with 5356 filler.', finish: 'Powder, paint, or chem film. Anodize is usable but not as even as 6061.', use: 'Brackets, covers, and enclosures that have to bend.' },
  { id: '6061-t6', name: 'Aluminum 6061-T6', family: 'aluminum', yieldMPa: 276, utsMPa: 310, density: 2700, kBias: 0.02, minRadiusOverT: 2.5, bendNote: 'T6 cracks on a tight bend. Plan on about 2.5×T, or form in T4 / annealed and age after.', weld: 'Welds well. The heat-affected zone drops back toward T4 strength.', finish: 'The one to anodize when the cosmetic matters.', use: 'Flat plates and machined parts. Not the default for a formed bracket.' },
  { id: '3003-h14', name: 'Aluminum 3003-H14', family: 'aluminum', yieldMPa: 145, utsMPa: 152, density: 2730, kBias: 0.01, minRadiusOverT: 0.5, bendNote: 'Very forgiving. About 0.5×T is a fair inside radius for sheet.', weld: 'Good.', finish: 'Paint. Anodize comes out dull.', use: 'Deep draws, spun covers, and low-strength shapes.' },
  { id: 'crs-1008', name: 'CRS 1008 / 1010', family: 'steel', yieldMPa: 180, utsMPa: 340, density: 7850, kBias: 0, minRadiusOverT: 0.8, bendNote: 'Commercial quality varies. About 0.8×T across the grain is a starting inside radius. Confirm the cert.', weld: 'Excellent.', finish: 'Powder, paint, zinc plate, black oxide.', use: 'General formed parts under about 3 mm.' },
  { id: 'hrpo', name: 'HRPO', family: 'steel', yieldMPa: 250, utsMPa: 380, density: 7850, kBias: 0, minRadiusOverT: 1, bendNote: 'Hot rolled, pickled, and oiled. About 1×T. The surface is rougher than CRS.', weld: 'Excellent.', finish: 'Powder and paint. The mill scale is already gone.', use: 'Thicker welded brackets and frames.' },
  { id: 'galv', name: 'Galvanized', family: 'steel', yieldMPa: 230, utsMPa: 340, density: 7850, kBias: 0, minRadiusOverT: 1, bendNote: 'About 1×T so the zinc does not crack off the outside of the bend.', weld: 'Only after the zinc is removed at the weld. The fume is the hazard.', finish: 'The zinc is the coating. Paint wants a wash primer.', use: 'Outdoor and damp parts that should not need paint to survive.' },
  { id: 'ss304', name: 'Stainless 304 annealed', family: 'stainless', yieldMPa: 215, utsMPa: 515, density: 8000, kBias: 0.03, minRadiusOverT: 1, bendNote: 'Annealed sheet bends at about 1×T and then springs. Half-hard is a different metal.', weld: 'Excellent TIG or MIG with matching filler.', finish: '2B, No. 4, or passivate. Powder if you need a color.', use: 'Corrosion and a clean appearance.' },
  { id: 'ss316', name: 'Stainless 316 annealed', family: 'stainless', yieldMPa: 205, utsMPa: 515, density: 8000, kBias: 0.03, minRadiusOverT: 1, bendNote: 'Slightly less willing than 304. About 1×T annealed, with more springback than mild steel.', weld: 'Excellent with 316 filler.', finish: 'Same family as 304.', use: 'Chlorides, marine air, and washdown.' },
  { id: 'ss301-hh', name: 'Stainless 301 half-hard', family: 'stainless', yieldMPa: 760, utsMPa: 1030, density: 7880, kBias: 0.04, minRadiusOverT: 3, bendNote: 'A spring temper. Plan on about 3×T or more. A weld wipes the temper out.', weld: 'Possible, and it anneals the joint.', finish: 'Same stainless finishes. Do not expect it to stay half-hard at a weld.', use: 'Clips and springs, not a general bracket.' },
  { id: 'copper-110', name: 'Copper 110 annealed', family: 'copper', yieldMPa: 70, utsMPa: 220, density: 8960, kBias: 0.01, minRadiusOverT: 0.5, bendNote: 'Annealed bus bar bends at about 0.5×T. Work-hardened temper needs more.', weld: 'Braze, or TIG with care.', finish: 'Bare (it tarnishes), tin, or nickel.', use: 'Electrical and thermal parts.' },
  { id: 'brass-260', name: 'Brass 260, about 1/4 hard', family: 'copper', yieldMPa: 275, utsMPa: 370, density: 8530, kBias: 0.01, minRadiusOverT: 1, bendNote: 'About 1×T at a quarter-hard temper. Annealed is easier. Confirm the temper on the cert.', weld: 'Brazing is kinder. Welding drives off zinc.', finish: 'Polish, lacquer, or nickel.', use: 'Decorative formed parts.' },
  { id: 'ti-gr2', name: 'Titanium grade 2', family: 'titanium', yieldMPa: 275, utsMPa: 345, density: 4510, kBias: 0.03, minRadiusOverT: 2, bendNote: 'About 2×T for annealed sheet. Bend it slowly. The surface galls if the tooling is rough.', weld: 'Good if the shield gas stays clean.', finish: 'Bare or anodize.', use: 'Corrosion and mass, when the cost is justified.' },
]

export function sheetMaterial(id: string): SheetMaterial {
  return SHEET_MATERIALS.find((entry) => entry.id === id) ?? SHEET_MATERIALS[0]
}

/** Air-bend K before the material bias. Clamped later. */
export function baseK(radiusOverThickness: number): number {
  const rt = Math.max(0, radiusOverThickness)
  const points: Array<[number, number]> = [
    [0.5, 0.33],
    [1, 0.38],
    [2, 0.42],
    [3, 0.45],
    [5, 0.5],
  ]
  if (rt <= points[0][0]) return points[0][1]
  const last = points[points.length - 1]
  if (rt >= last[0]) return last[1]
  for (let index = 1; index < points.length; index += 1) {
    const right = points[index]
    const left = points[index - 1]
    if (rt > right[0]) continue
    const span = right[0] - left[0]
    const fraction = span === 0 ? 0 : (rt - left[0]) / span
    return left[1] + fraction * (right[1] - left[1])
  }
  return last[1]
}

export function recommendedK(radius: number, thickness: number, materialId: string): number {
  if (!(thickness > 0)) throw new Error('Thickness must be positive.')
  const material = sheetMaterial(materialId)
  const k = baseK(radius / thickness) + material.kBias
  return Math.min(0.5, Math.max(0.25, k))
}

export function bendAllowance(angleDeg: number, radius: number, k: number, thickness: number): number {
  assertBend(angleDeg, radius, k, thickness)
  const radians = (angleDeg * Math.PI) / 180
  return radians * (radius + k * thickness)
}

export function outsideSetback(angleDeg: number, radius: number, thickness: number): number {
  if (!(angleDeg > 0) || angleDeg >= 180) throw new Error('Bend angle must be between 0 and 180 degrees.')
  if (!(radius >= 0) || !(thickness > 0)) throw new Error('Radius and thickness must be positive.')
  return Math.tan((angleDeg * Math.PI) / 180 / 2) * (radius + thickness)
}

export function bendDeduction(angleDeg: number, radius: number, k: number, thickness: number): number {
  return 2 * outsideSetback(angleDeg, radius, thickness) - bendAllowance(angleDeg, radius, k, thickness)
}

/** Outside flange lengths, minus one deduction per bend. */
export function flatFromOutside(flangeA: number, flangeB: number, bends: number, deduction: number): number {
  if (!(flangeA > 0) || !(flangeB > 0)) throw new Error('Both flanges must be positive.')
  if (!(bends >= 0) || !Number.isInteger(bends)) throw new Error('Bend count must be a whole number.')
  return flangeA + flangeB - bends * deduction
}

export function kFromAllowance(allowance: number, angleDeg: number, radius: number, thickness: number): number {
  if (!(allowance > 0) || !(thickness > 0) || !(angleDeg > 0)) throw new Error('Allowance, angle, and thickness must be positive.')
  const radians = (angleDeg * Math.PI) / 180
  return allowance / (radians * thickness) - radius / thickness
}

/** One test coupon: outside flange A, outside flange B, one bend, measured flat. */
export function kFromMeasuredFlat(input: {
  flat: number
  flangeA: number
  flangeB: number
  angleDeg: number
  radius: number
  thickness: number
}): { allowance: number; k: number } {
  const setback = outsideSetback(input.angleDeg, input.radius, input.thickness)
  const allowance = input.flat - input.flangeA - input.flangeB + 2 * setback
  if (!(allowance > 0)) throw new Error('That flat is shorter than the two flanges with the setback removed. Check which lengths you measured.')
  return { allowance, k: kFromAllowance(allowance, input.angleDeg, input.radius, input.thickness) }
}

export function angleFromAllowance(allowance: number, radius: number, k: number, thickness: number): number {
  if (!(allowance > 0)) throw new Error('Allowance must be positive.')
  const inside = radius + k * thickness
  if (!(inside > 0)) throw new Error('Radius and K·T must be positive.')
  return (allowance / inside) * (180 / Math.PI)
}

export function radiusFromAllowance(allowance: number, angleDeg: number, k: number, thickness: number): number {
  const radians = (angleDeg * Math.PI) / 180
  if (!(radians > 0)) throw new Error('Angle must be positive.')
  return allowance / radians - k * thickness
}

export function thicknessFromAllowance(allowance: number, angleDeg: number, radius: number, k: number): number {
  if (!(k > 0)) throw new Error('K must be positive to solve thickness.')
  const radians = (angleDeg * Math.PI) / 180
  return (allowance / radians - radius) / k
}

export function flangeFromFlat(flat: number, flangeA: number, bends: number, deduction: number): number {
  return flat - flangeA + bends * deduction
}

export function minInsideRadius(materialId: string, thickness: number): number {
  if (!(thickness > 0)) throw new Error('Thickness must be positive.')
  return sheetMaterial(materialId).minRadiusOverT * thickness
}

export function minFlange(thickness: number, radius: number): number {
  return 4 * thickness + radius
}

export function holeToBend(thickness: number, radius: number): number {
  return 2.5 * thickness + radius
}

export function holeToEdge(thickness: number): number {
  return Math.max(2 * thickness, 0.0015)
}

export function minHole(thickness: number): number {
  return thickness
}

/** Air-bend die opening. 8×T is the middle of the usual 6–12×T band. */
export function suggestedVDie(thickness: number): number {
  return 8 * thickness
}

/** Mild-steel air-bend estimate: inside radius is about 16% of the vee opening. */
export function airBendRadius(vOpening: number): number {
  return 0.16 * vOpening
}

function assertBend(angleDeg: number, radius: number, k: number, thickness: number) {
  if (!(angleDeg > 0) || angleDeg >= 180) throw new Error('Bend angle must be between 0 and 180 degrees.')
  if (!(radius >= 0)) throw new Error('Inside radius cannot be negative.')
  if (!(thickness > 0)) throw new Error('Thickness must be positive.')
  if (!(k > 0) || k > 0.5) throw new Error('K-factor must be between 0 and 0.5.')
}

export type GaugeFamily = 'steel' | 'galvanized' | 'stainless' | 'aluminum'

/** Nominal gauge thickness in millimetres. Steel and stainless follow manufacturers' standard gage. Aluminum does not. */
export const GAUGES: Array<{ family: GaugeFamily; gauge: number; mm: number }> = [
  ...steelGauges('steel'),
  ...steelGauges('stainless'),
  { family: 'galvanized', gauge: 10, mm: 0.138 * 25.4 },
  { family: 'galvanized', gauge: 12, mm: 0.1084 * 25.4 },
  { family: 'galvanized', gauge: 14, mm: 0.0785 * 25.4 },
  { family: 'galvanized', gauge: 16, mm: 0.0635 * 25.4 },
  { family: 'galvanized', gauge: 18, mm: 0.0516 * 25.4 },
  { family: 'galvanized', gauge: 20, mm: 0.0396 * 25.4 },
  { family: 'galvanized', gauge: 22, mm: 0.0336 * 25.4 },
  { family: 'galvanized', gauge: 24, mm: 0.0276 * 25.4 },
  { family: 'galvanized', gauge: 26, mm: 0.0217 * 25.4 },
  { family: 'aluminum', gauge: 10, mm: 0.1019 * 25.4 },
  { family: 'aluminum', gauge: 12, mm: 0.0808 * 25.4 },
  { family: 'aluminum', gauge: 14, mm: 0.0641 * 25.4 },
  { family: 'aluminum', gauge: 16, mm: 0.0508 * 25.4 },
  { family: 'aluminum', gauge: 18, mm: 0.0403 * 25.4 },
  { family: 'aluminum', gauge: 20, mm: 0.032 * 25.4 },
  { family: 'aluminum', gauge: 22, mm: 0.0253 * 25.4 },
  { family: 'aluminum', gauge: 24, mm: 0.0201 * 25.4 },
]

function steelGauges(family: 'steel' | 'stainless'): Array<{ family: GaugeFamily; gauge: number; mm: number }> {
  const inches: Array<[number, number]> = [
    [10, 0.1345],
    [11, 0.1196],
    [12, 0.1046],
    [14, 0.0747],
    [16, 0.0598],
    [18, 0.0478],
    [20, 0.0359],
    [22, 0.0299],
    [24, 0.0239],
    [26, 0.0179],
  ]
  return inches.map(([gauge, inch]) => ({ family, gauge, mm: inch * 25.4 }))
}

export function gaugeThickness(family: GaugeFamily, gauge: number): number | null {
  return GAUGES.find((row) => row.family === family && row.gauge === gauge)?.mm ?? null
}

export type ProcessNote = {
  id: string
  name: string
  summary: string
  tolerance: string
}

export const PROCESSES: ProcessNote[] = [
  { id: 'laser', name: 'Laser', summary: 'The default profile cut for steel, stainless, and aluminum sheet. A heat-affected edge, small kerf, and holes smaller than the thickness get tapered.', tolerance: 'About ±0.1 mm on a small profile, ±0.2 mm as the sheet gets large. Confirm the quote.' },
  { id: 'waterjet', name: 'Waterjet', summary: 'No heat. Cuts titanium, thick plate, and anything the laser will not. The jet lags on thick stock, so the bottom of the edge is not the top.', tolerance: 'About ±0.1 to ±0.2 mm. Taper grows with thickness.' },
  { id: 'punch', name: 'Turret punch', summary: 'Fast hole patterns in thin sheet. Nibbled contours show scallops. A forming station can lance, louvre, and emboss.', tolerance: 'About ±0.1 mm on hole position in a small panel.' },
  { id: 'shear', name: 'Shear', summary: 'Straight cuts only. The edge is twisted and needs a deburr. Fine for blanks, not for a finished profile.', tolerance: 'About ±0.4 mm, and the edge is not a machined face.' },
  { id: 'brake', name: 'Press brake', summary: 'Air bending is the usual process: the V opening is about 6–12×T, and the inside radius lands near 0.16×V for mild steel. Bottoming hits the die and repeats the angle better. Coining thins the bend and marks the sheet.', tolerance: 'Air bend about ±1° and ±0.4 mm on a short flange. Bottoming is tighter. A long flange stacks the angle error.' },
  { id: 'roll', name: 'Roll forming', summary: 'A constant section in long lengths, once the volume pays for the rolls. Not a prototype process.', tolerance: 'The section is repeatable. End flare and springback are designed into the rolls.' },
  { id: 'stamp', name: 'Stamping and progressive dies', summary: 'The cheap part at volume and the expensive tool. Use it when the quantity is real and the shape has stopped moving.', tolerance: 'Holes and forms can hold a few hundredths of a millimetre once the die is bought off. The first articles are the die, not the print.' },
  { id: 'draw', name: 'Deep draw', summary: 'A cup or a pan from a blank. Needs draw radii, a binder, and a material that will stretch (3003, annealed steel, annealed stainless).', tolerance: 'Wall thickness thins. The print should allow it instead of calling the stock gauge on the wall.' },
  { id: 'hem', name: 'Hemming', summary: 'An open hem (about a thickness of inside diameter, return about 4×T) makes a safe edge. A closed hem wants a two-hit process and a ductile alloy.', tolerance: 'The return length is the hard dimension. Leave it looser than a machined face.' },
  { id: 'pem', name: 'PEM and self-clinching', summary: 'A nut, stud, or standoff pressed into a hole. The hole diameter and the sheet hardness come from the hardware maker’s chart, not from a drill chart.', tolerance: 'The hole is the critical callout. Too big and it spins. Too small and it cracks the sheet.' },
  { id: 'rivet', name: 'Rivets and clinching', summary: 'A rivet or a clinch joins sheets without the heat of a weld. Clinch needs access for the punch and the die, and enough ductility.', tolerance: 'Edge distance follows the rivet maker. A clinch is not a structural weld.' },
  { id: 'weld', name: 'Spot, TIG, and MIG', summary: 'Spot welds for lap joints in steel and stainless. TIG for a clean corner. MIG for thicker steel. Galvanized wants the zinc gone at the weld. 6061 loses temper next to the bead.', tolerance: 'A weld is not a ±0.1 mm process. Fixture the part, and call the holes that matter after welding if you must.' },
  { id: 'deburr', name: 'Deburring', summary: 'Laser and punch edges cut. A tumble, a grain, or a hand break is part of the part. A cosmetic face should say which face stays up.', tolerance: 'Deburr removes a few tenths at a corner. Do not stack a tight profile on a tumbled edge.' },
  { id: 'finish', name: 'Finish', summary: 'Anodize for 6061. Powder or paint for steel and 5052. Plate for corrosion or conductivity. Passivate stainless; it does not add thickness. Mask threads and ground points.', tolerance: 'Powder is often 50–100 µm and will close a tight slot. Anodize is thinner. Call mask notes on the print.' },
]

export const DFM_TIPS: Array<{ title: string; body: string }> = [
  { title: 'Call thickness in millimetres', body: 'A gauge number is not a thickness. 16 gauge steel is not 16 gauge aluminum. Put the millimetres on the drawing and treat the gauge as a purchasing note.' },
  { title: 'Grain direction', body: 'Bend across the grain when the radius is close to the minimum. Show the grain on the flat if a hem or a tight bend will crack with it.' },
  { title: 'One radius if you can', body: 'Every inside radius that matches the same V die is a setup you do not buy. A 1 mm radius and a 4 mm radius on the same part is two tools.' },
  { title: 'Flange before the hole', body: 'A hole closer than about 2.5×T + R to the bend line stretches into an oval. Move it, or bend first and pierce after, and say so.' },
  { title: 'Relief', body: 'A bend that runs into an edge tears. A relief slot about as wide as the thickness, past the bend tangent, lets the flange form.' },
  { title: 'Hardware holes', body: 'Self-clinching hardware fails in holes that were “close.” Copy the maker’s hole, the minimum sheet thickness, and the distance to the bend.' },
  { title: 'Weld and then the temper is gone', body: '6061-T6 and half-hard 301 do not keep their strength next to a weld. If the joint is structural, design for the soft zone.' },
  { title: 'Cost', body: 'The cost drivers are the number of bends, the number of tools, cosmetic faces, tight angles, hardware, and whether a welder has to fixture it. A flat laser part is cheap. A seven-bend enclosure with PEM nuts is not.' },
]
