import { INCH } from '@/lib/constants'

const IN4_TO_M4 = INCH ** 4
const IN2_TO_M2 = INCH ** 2
const LB_PER_IN_TO_KG_PER_M = 0.45359237 / INCH
const CM4_TO_M4 = 1e-8
const CM2_TO_M2 = 1e-4
const CM3_TO_M3 = 1e-6

export type ExtrusionProfile = {
  id: string
  name: string
  series: string
  standard: 'inch' | 'metric'
  /** Full outside size associated with catalog Ix, meters. */
  depthX: number
  depthY: number
  area: number
  ix: number
  iy: number
  massPerLength: number
  it: number | null
  wt: number | null
  source: string
  note: string
}

type InchProfile = {
  id: string
  name: string
  series: string
  widthIn: number
  heightIn: number
  ixIn4: number
  iyIn4: number
  areaIn2: number
  lbPerIn: number
  source: string
  note: string
}

type MetricProfile = {
  id: string
  name: string
  series: string
  widthMm: number
  heightMm: number
  ixCm4: number
  iyCm4: number
  areaCm2: number
  kgPerM: number
  itCm4: number | null
  wtCm3: number | null
  source: string
  note: string
}

function fromInch(profile: InchProfile): ExtrusionProfile {
  return {
    id: profile.id,
    name: profile.name,
    series: profile.series,
    standard: 'inch',
    depthX: profile.heightIn * INCH,
    depthY: profile.widthIn * INCH,
    area: profile.areaIn2 * IN2_TO_M2,
    ix: profile.ixIn4 * IN4_TO_M4,
    iy: profile.iyIn4 * IN4_TO_M4,
    massPerLength: profile.lbPerIn * LB_PER_IN_TO_KG_PER_M,
    it: null,
    wt: null,
    source: profile.source,
    note: profile.note,
  }
}

function fromMetric(profile: MetricProfile): ExtrusionProfile {
  return {
    id: profile.id,
    name: profile.name,
    series: profile.series,
    standard: 'metric',
    depthX: profile.heightMm / 1000,
    depthY: profile.widthMm / 1000,
    area: profile.areaCm2 * CM2_TO_M2,
    ix: profile.ixCm4 * CM4_TO_M4,
    iy: profile.iyCm4 * CM4_TO_M4,
    massPerLength: profile.kgPerM,
    it: profile.itCm4 == null ? null : profile.itCm4 * CM4_TO_M4,
    wt: profile.wtCm3 == null ? null : profile.wtCm3 * CM3_TO_M3,
    source: profile.source,
    note: profile.note,
  }
}

const INCH_NOTE =
  '80/20.net currently lists the alloy as 6063-T6 with 25 ksi yield. Older Catalog 18 lists 6105-T5. Geometry here is the published section, not a yield.'

const INCH_PROFILES: InchProfile[] = [
  {
    id: '8020-1010',
    name: '80/20 1010',
    series: '80/20 10 series',
    widthIn: 1,
    heightIn: 1,
    ixIn4: 0.0442,
    iyIn4: 0.0442,
    areaIn2: 0.437,
    lbPerIn: 0.0424,
    source: 'https://8020.net/1010.html — Ix = Iy = 0.0442 in⁴, area 0.437 in², 0.0424 lb/in.',
    note: INCH_NOTE,
  },
  {
    id: '8020-1020',
    name: '80/20 1020',
    series: '80/20 10 series',
    widthIn: 1,
    heightIn: 2,
    ixIn4: 0.3078,
    iyIn4: 0.0833,
    areaIn2: 0.787,
    lbPerIn: 0.0768,
    source: 'https://8020.net/1020.html — Ix = 0.3078 in⁴, Iy = 0.0833 in⁴, area 0.787 in², 0.0768 lb/in.',
    note: `${INCH_NOTE} Ix is the strong axis, across the 2 inch depth.`,
  },
  {
    id: '8020-1515',
    name: '80/20 1515',
    series: '80/20 15 series',
    widthIn: 1.5,
    heightIn: 1.5,
    ixIn4: 0.2542,
    iyIn4: 0.2542,
    areaIn2: 1.152,
    lbPerIn: 0.1123,
    source: 'https://8020.net/1515.html — Ix = Iy = 0.2542 in⁴, area 1.152 in², 0.1123 lb/in.',
    note: INCH_NOTE,
  },
  {
    id: '8020-2020',
    name: '80/20 2020',
    series: '80/20 10 series',
    widthIn: 2,
    heightIn: 2,
    ixIn4: 0.5509,
    iyIn4: 0.5509,
    areaIn2: 1.2079,
    lbPerIn: 1.406 / 12,
    source: '80/20 Catalog 18 fractional section — Ix = Iy = 0.5509 in⁴, area 1.2079 in², 1.406 lb/ft.',
    note: INCH_NOTE,
  },
  {
    id: '8020-1530',
    name: '80/20 1530',
    series: '80/20 15 series',
    widthIn: 1.5,
    heightIn: 3,
    ixIn4: 1.8042,
    iyIn4: 0.4824,
    areaIn2: 2.0798,
    lbPerIn: 2.4209 / 12,
    source: '80/20 Catalog 18 fractional section — Ix = 1.8042 in⁴, Iy = 0.4824 in⁴, area 2.0798 in², 2.4209 lb/ft.',
    note: `${INCH_NOTE} Ix is the strong axis, across the 3 inch depth.`,
  },
  {
    id: '8020-3030',
    name: '80/20 3030',
    series: '80/20 15 series',
    widthIn: 3,
    heightIn: 3,
    ixIn4: 3.4133,
    iyIn4: 3.4133,
    areaIn2: 3.212,
    lbPerIn: 0.3132,
    source: 'https://8020.net/3030.html — Ix = Iy = 3.4133 in⁴, area 3.212 in², 0.3132 lb/in.',
    note: `${INCH_NOTE} Catalog 18 listed a slightly different area (3.4477 in²). This row follows the current product page.`,
  },
]

const METRIC_PROFILES: MetricProfile[] = [
  {
    id: 'bosch-20x20',
    name: 'Bosch Rexroth 20×20',
    series: 'Bosch 6 mm slot',
    widthMm: 20,
    heightMm: 20,
    ixCm4: 0.7,
    iyCm4: 0.7,
    areaCm2: (0.4 / 2700) * 1e4,
    kgPerM: 0.4,
    itCm4: 0.08,
    wtCm3: 0.17,
    source: 'Bosch Rexroth strut profile 20×20, part 3842992888. Ix = Iy = 0.7 cm⁴, mass 0.4 kg/m, It = 0.08 cm⁴, Wt = 0.17 cm³.',
    note: 'Cross-sectional area is derived from the published mass and 2700 kg/m³. It is not a printed area.',
  },
  {
    id: 'bosch-40x40l',
    name: 'Bosch Rexroth 40×40 L',
    series: 'Bosch 10 mm slot',
    widthMm: 40,
    heightMm: 40,
    ixCm4: 9.1,
    iyCm4: 9.1,
    areaCm2: 5.6,
    kgPerM: 1.5,
    itCm4: 1.3,
    wtCm3: 0.74,
    source: 'Bosch Rexroth 40×40L, part 3842993126. Ix = Iy = 9.1 cm⁴, A = 5.6 cm², 1.5 kg/m, It = 1.3 cm⁴, Wt = 0.74 cm³.',
    note: 'Light profile, not the heavier one-slot 40×40.',
  },
  {
    id: 'item-8-40x40-e',
    name: 'item 8 40×40 E',
    series: 'item line 8',
    widthMm: 40,
    heightMm: 40,
    ixCm4: 4.82,
    iyCm4: 4.82,
    areaCm2: 4.09,
    kgPerM: 1.1,
    itCm4: 0.7,
    wtCm3: null,
    source: 'https://www.item24.com/en-us/profile-8-w40x40-e-natural-7000110 — A = 4.09 cm², Ix = Iy = 4.82 cm⁴, It = 0.7 cm⁴, 1.1 kg/m, Wx = 1.95 cm³.',
    note: 'Economy profile. About 45% lighter than the standard 40×40. No Wt published, so torsion stress is not calculated.',
  },
  {
    id: 'item-8-40x40-light',
    name: 'item 8 40×40 light',
    series: 'item line 8',
    widthMm: 40,
    heightMm: 40,
    ixCm4: 9,
    iyCm4: 9,
    areaCm2: 6.46,
    kgPerM: 1.74,
    itCm4: 1.36,
    wtCm3: null,
    source: 'item Profile 8 40×40 light, natural. Ix = Iy = 9 cm⁴, A = 6.46 cm², It = 1.36 cm⁴, 1.74 kg/m.',
    note: 'Ix is published as 9 cm⁴ on the product page and may be rounded. No Wt, so torsion stress is not calculated.',
  },
  {
    id: 'item-8-40x40',
    name: 'item 8 40×40',
    series: 'item line 8',
    widthMm: 40,
    heightMm: 40,
    ixCm4: 13.96,
    iyCm4: 13.96,
    areaCm2: 9.16,
    kgPerM: 2.47,
    itCm4: 1.88,
    wtCm3: null,
    source: 'https://www.item24.com/en-us/profile-8-40x40-natural-2603 — A = 9.16 cm², Ix = Iy = 13.96 cm⁴, It = 1.88 cm⁴, 2.47 kg/m, Wx = 6.98 cm³.',
    note: 'Standard profile. Wx matches Ix / (20 mm). No Wt published, so torsion stress is not calculated.',
  },
]

export const EXTRUSIONS: ExtrusionProfile[] = [
  ...INCH_PROFILES.map(fromInch),
  ...METRIC_PROFILES.map(fromMetric),
]

export function extrusionById(id: string): ExtrusionProfile | undefined {
  return EXTRUSIONS.find((profile) => profile.id === id)
}

export const EXTRUSION_SERIES = [...new Set(EXTRUSIONS.map((profile) => profile.series))]
