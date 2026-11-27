/** Screening specific tensions, N per mm of width. Confirm the width on the maker’s power table at the real speed. */
export const TIMING_PROFILES = [
  { id: 'gt2', name: 'GT2', pitchMm: 2, widthsMm: [6, 9, 15], tensionPerMm: 3.5, modulusPerMm: 2000 },
  { id: 'gt3', name: 'GT3', pitchMm: 3, widthsMm: [9, 15, 25], tensionPerMm: 5, modulusPerMm: 2800 },
  { id: 'htd3', name: 'HTD 3M', pitchMm: 3, widthsMm: [6, 9, 15], tensionPerMm: 6, modulusPerMm: 3500 },
  { id: 'htd5', name: 'HTD 5M', pitchMm: 5, widthsMm: [9, 15, 25], tensionPerMm: 10, modulusPerMm: 5000 },
  { id: 'htd8', name: 'HTD 8M', pitchMm: 8, widthsMm: [20, 30, 50, 85], tensionPerMm: 16, modulusPerMm: 7000 },
  { id: 't5', name: 'T5', pitchMm: 5, widthsMm: [10, 16, 25], tensionPerMm: 6, modulusPerMm: 3000 },
  { id: 't10', name: 'T10', pitchMm: 10, widthsMm: [16, 25, 32, 50], tensionPerMm: 12, modulusPerMm: 4500 },
  { id: 'at5', name: 'AT5', pitchMm: 5, widthsMm: [10, 16, 25, 32], tensionPerMm: 8, modulusPerMm: 4000 },
  { id: 'at10', name: 'AT10', pitchMm: 10, widthsMm: [16, 25, 32, 50], tensionPerMm: 18, modulusPerMm: 6500 },
] as const

export type TimingId = (typeof TIMING_PROFILES)[number]['id']

/** Classical V-belt sections. Top width and thickness are the usual metric equivalents of the inch sections. */
export const VBELT_SECTIONS = [
  { id: 'A', name: 'A', topMm: 13, thickMm: 8 },
  { id: 'B', name: 'B', topMm: 17, thickMm: 11 },
  { id: 'C', name: 'C', topMm: 22, thickMm: 14 },
  { id: 'D', name: 'D', topMm: 32, thickMm: 19 },
  { id: 'E', name: 'E', topMm: 38, thickMm: 23 },
] as const

/**
 * ANSI minimum tensile strength from the public Tsubaki G8 / DID sheets.
 * ISO names are the equal-pitch British sizes. Their working load here uses that ANSI minimum; confirm ISO 606 on the chain card.
 */
export const CHAINS = [
  { id: '25', ansi: '25', iso: '', pitchMm: 6.35, tensileN: 3500, massKgPerM: 0.13 },
  { id: '35', ansi: '35', iso: '06B', pitchMm: 9.525, tensileN: 7900, massKgPerM: 0.33 },
  { id: '40', ansi: '40', iso: '08B', pitchMm: 12.7, tensileN: 13900, massKgPerM: 0.64 },
  { id: '50', ansi: '50', iso: '10B', pitchMm: 15.875, tensileN: 21800, massKgPerM: 1.04 },
  { id: '60', ansi: '60', iso: '12B', pitchMm: 19.05, tensileN: 31300, massKgPerM: 1.53 },
  { id: '80', ansi: '80', iso: '16B', pitchMm: 25.4, tensileN: 55600, massKgPerM: 2.66 },
] as const

/** Shigley multi-strand factors: two strands transmit 1.7, not 2. */
export const STRAND_FACTORS = [1, 1.7, 2.5, 3.3, 3.9, 4.6] as const

/** Shigley Example 17-5 reports about 72.2 hp for one strand of No. 140 on 17 teeth at 300 rpm. */
export const CHAIN_140_HP_AT_300_RPM = 72.2

export function timingProfile(id: string) {
  return TIMING_PROFILES.find((profile) => profile.id === id) ?? TIMING_PROFILES[4]
}

export function chainById(id: string) {
  return CHAINS.find((chain) => chain.id === id) ?? CHAINS[2]
}

export function pitchDiameter(pitchM: number, teeth: number): number {
  if (!(pitchM > 0) || !(teeth > 0)) throw new Error('Pitch and tooth count must be positive.')
  return (pitchM * teeth) / Math.PI
}

export function teethInMesh(wrapRad: number, teeth: number): number {
  return (wrapRad / (2 * Math.PI)) * teeth
}

/** Polygonal speed ripple. (v_max − v_min) / v_max = 1 − cos(π / N). */
export function chordalVariation(teeth: number): number {
  if (!(teeth > 2)) throw new Error('A sprocket needs at least 3 teeth.')
  return 1 - Math.cos(Math.PI / teeth)
}

export function designPower(power: number, service: number): number {
  if (!(power > 0)) throw new Error('Power must be positive.')
  if (!(service > 0)) throw new Error('Service factor must be positive.')
  return power * service
}

export function beltsNeeded(design: number, perBelt: number): number {
  if (!(perBelt > 0)) throw new Error('The belt rating must be positive.')
  return Math.ceil(design / perBelt - 1e-12)
}

export function strandsNeeded(design: number, perStrand: number): number {
  if (!(perStrand > 0)) throw new Error('The strand rating must be positive.')
  for (let index = 0; index < STRAND_FACTORS.length; index += 1) {
    const factor = STRAND_FACTORS[index] ?? 1
    if (perStrand * factor >= design - 1e-9) return index + 1
  }
  return STRAND_FACTORS.length + 1
}

export function chainPitches(center: number, pitch: number, teeth1: number, teeth2: number): number {
  if (!(center > 0) || !(pitch > 0)) throw new Error('Center distance and pitch must be positive.')
  const spans = center / pitch
  const delta = teeth2 - teeth1
  return 2 * spans + (teeth1 + teeth2) / 2 + (delta * delta) / (4 * Math.PI * Math.PI * spans)
}

export function centerFromPitches(pitches: number, pitch: number, teeth1: number, teeth2: number): number {
  const k = pitches - (teeth1 + teeth2) / 2
  const term = ((teeth2 - teeth1) / (2 * Math.PI)) ** 2
  const disc = k * k - 8 * term
  if (!(disc >= 0)) throw new Error('That chain is too short for these sprockets.')
  return (pitch / 4) * (k + Math.sqrt(disc))
}

/** Next even pitch count at or above the exact length. An odd count would need an offset link. */
export function evenPitches(exact: number): { pitches: number; offset: boolean } {
  const up = Math.ceil(exact - 1e-9)
  const odd = up % 2 === 1
  return { pitches: odd ? up + 1 : up, offset: odd }
}

export function centerFromOpenLength(length: number, diameter1: number, diameter2: number): number {
  const a = (Math.PI * (diameter1 + diameter2)) / 2
  const b = (diameter2 - diameter1) ** 2 / 4
  const target = length
  const k = target - a
  const disc = k * k - 8 * b
  if (!(disc >= 0)) throw new Error('That belt is too short for these pulleys.')
  return (k + Math.sqrt(disc)) / 4
}

export function nearestStockTeeth(exact: number, pitchMm: number): number {
  const min = pitchMm <= 3 ? 80 : 40
  const max = pitchMm <= 3 ? 600 : 400
  const rounded = Math.round(exact)
  const even = rounded % 2 === 0 ? rounded : rounded + 1
  return Math.min(max, Math.max(min, even))
}

export function vBeltTensions(input: {
  power: number
  speed: number
  wrap: number
  friction: number
  massPerLength: number
}): { tight: number; slack: number; centrifugal: number; pretension: number; ratio: number } {
  if (!(input.speed > 0)) throw new Error('Belt speed must be positive.')
  if (!(input.friction > 0) || !(input.wrap > 0)) throw new Error('Friction and wrap must be positive.')
  const ratio = Math.exp(input.friction * input.wrap)
  const delta = input.power / input.speed
  const centrifugal = Math.max(0, input.massPerLength) * input.speed * input.speed
  const slack = delta / (ratio - 1) + centrifugal
  const tight = slack + delta
  return { tight, slack, centrifugal, pretension: (tight + slack) / 2 - centrifugal, ratio }
}

export function shaftLoad(tight: number, slack: number, wrap: number): number {
  return Math.sqrt(tight * tight + slack * slack - 2 * tight * slack * Math.cos(wrap))
}

export function lubrication(speed: number): 'manual' | 'bath' | 'stream' {
  if (speed < 3) return 'manual'
  if (speed < 8) return 'bath'
  return 'stream'
}

export type DriveFlag = { tone: 'pass' | 'warn' | 'fail'; text: string }

export function driveFlags(input: {
  kind: 'timing' | 'vbelt' | 'chain'
  teethDriver: number
  teethDriven: number
  mesh: number
  smallWrap: number
  speed: number
  ratio: number
  center: number
  pitch: number
  sumDiameter: number
}): DriveFlag[] {
  const flags: DriveFlag[] = []
  if (input.kind !== 'vbelt') {
    flags.push(input.mesh >= 6
      ? { tone: 'pass', text: `${input.mesh.toFixed(1)} teeth in mesh. The screening minimum is 6.` }
      : { tone: 'fail', text: `${input.mesh.toFixed(1)} teeth in mesh. Fewer than 6 needs a wider belt or a larger pulley.` })
  }
  if (input.kind === 'chain') {
    flags.push(input.teethDriver >= 17
      ? { tone: 'pass', text: `${input.teethDriver} teeth on the small sprocket. 17 is the usual minimum.` }
      : { tone: 'warn', text: `${input.teethDriver} teeth on the small sprocket. Below 17 the chordal ripple and the wear both climb.` })
    const odd = input.teethDriver % 2 === 1 && input.teethDriven % 2 === 1
    flags.push(odd
      ? { tone: 'pass', text: 'Both sprockets are odd. That spreads wear around the chain.' }
      : { tone: 'warn', text: 'An even sprocket meets the same link every revolution. Odd counts wear more evenly.' })
  }
  const wrapDeg = (input.smallWrap * 180) / Math.PI
  flags.push(wrapDeg >= 120
    ? { tone: 'pass', text: `Small wrap ${wrapDeg.toFixed(0)}°. The screening line is 120°.` }
    : { tone: 'fail', text: `Small wrap ${wrapDeg.toFixed(0)}°. Under 120° the drive needs an idler or a longer center.` })
  const speedLimit = input.kind === 'chain' ? 15 : input.kind === 'vbelt' ? 30 : 40
  flags.push(input.speed <= speedLimit
    ? { tone: 'pass', text: `Belt or chain speed ${input.speed.toFixed(1)} m/s.` }
    : { tone: 'warn', text: `Speed ${input.speed.toFixed(1)} m/s is above the ${speedLimit} m/s screening line for this drive.` })
  flags.push(input.ratio <= 7
    ? { tone: 'pass', text: `Ratio ${input.ratio.toFixed(2)}. One stage is comfortable under about 7.` }
    : { tone: 'warn', text: `Ratio ${input.ratio.toFixed(2)}. Above about 7:1, split it into two stages.` })
  const low = 0.7 * input.sumDiameter
  const high = input.kind === 'chain' ? 50 * input.pitch : 2 * input.sumDiameter
  const centerOk = input.center >= low && input.center <= high
  flags.push(centerOk
    ? { tone: 'pass', text: 'Center distance is inside the usual range.' }
    : { tone: 'warn', text: input.center < low ? 'Center distance is short for these diameters.' : 'Center distance is long for one span. Sag and whip get harder to control.' })
  return flags
}
