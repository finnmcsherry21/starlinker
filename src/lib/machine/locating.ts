import { diamondLand } from '@/lib/machine/fixture'
import { pressFit } from '@/lib/machine/pressfit'
import { requireFinite } from '@/lib/validate'

/** Nominal size with a positive plus and a positive minus. */
export type SizeBand = { nominal: number; plus: number; minus: number }

export type LocatingPress = {
  /** Press shank diameter, m. */
  pin: number
  /** Plate hole diameter, m. */
  hole: number
  /** Engagement, m. */
  length: number
  /** Plate outer size. Null uses ten pin diameters, the large-plate Lamé limit. */
  plateOuter: number | null
  modulus: number
  poisson: number
  friction: number
}

export type LocatingInput = {
  roundHole: SizeBand
  roundPin: SizeBand
  diamondHole: SizeBand
  diamondPin: SizeBand
  /** Nominal center distance, m. */
  center: number
  /** ± on the part center distance, m. */
  partTol: number
  /** ± on the fixture center distance, m. */
  fixtureTol: number
  /** Diamond land width, m. */
  land: number
  /** Null skips the shear check. */
  load: number | null
  allowableShear: number | null
  press: LocatingPress | null
}

export type LocatingResult = {
  roundMin: number
  roundMax: number
  /** Half the loosest round-pin clearance. The part can shift this far. */
  float: number
  diamondMin: number
  diamondMax: number
  diamondPinMmc: number
  /** Part ± plus fixture ±. */
  mismatch: number
  /** w = C_min d / V. Infinite when the centers match exactly. */
  landMax: number
  /** V this land can absorb, C_min d / w. */
  mismatchCapacity: number
  /** Tightest diamond clearance this land needs, w V / d. */
  clearanceRequired: number
  roundEnters: boolean
  diamondEnters: boolean
  landOk: boolean
  assembles: boolean
  /** Each side of the diamond-pin rattle, radians. */
  angleEach: number
  angleTotal: number
  shear: { area: number; stress: number; capacity: number; factor: number } | null
  press: { interference: number; pressure: number; axial: number; hoop: number } | null
}

function band(name: string, size: SizeBand): { min: number; max: number } {
  const nominal = requireFinite(name, size.nominal)
  const plus = requireFinite(`${name} plus`, size.plus, { min: 0 })
  const minus = requireFinite(`${name} minus`, size.minus, { min: 0 })
  if (!(nominal > 0)) throw new Error(`${name} must be positive.`)
  const min = nominal - minus
  const max = nominal + plus
  if (!(min > 0)) throw new Error(`${name} minus tolerance consumes the whole size.`)
  return { min, max }
}

/** Loosest and tightest diametral clearance. Tightest uses the largest pin in the smallest hole. */
export function diametralClearance(hole: SizeBand, pin: SizeBand, holeName: string, pinName: string): { min: number; max: number; pinMmc: number; pinMin: number } {
  const holes = band(holeName, hole)
  const pins = band(pinName, pin)
  return { min: holes.min - pins.max, max: holes.max - pins.min, pinMmc: pins.max, pinMin: pins.min }
}

/**
 * Maximum diamond land, w = C d / V.
 * C is the tightest diametral clearance, d the largest pin, V the center-distance mismatch.
 * Carr Lane diamond-pin relief and the same small-clearance relation in fixture design texts.
 */
export function allowableLand(clearanceMin: number, pinMmc: number, mismatch: number): number {
  if (!(clearanceMin > 0)) return 0
  if (!(mismatch > 0)) return Number.POSITIVE_INFINITY
  return diamondLand(clearanceMin, pinMmc, mismatch)
}

/** Mismatch a land can still swallow. Inverse of w = C d / V. */
export function mismatchForLand(clearanceMin: number, pinMmc: number, land: number): number {
  const c = requireFinite('Clearance', clearanceMin)
  const d = requireFinite('Pin diameter', pinMmc)
  const w = requireFinite('Land', land)
  if (!(c > 0) || !(d > 0) || !(w > 0)) throw new Error('Clearance, pin diameter, and land must be positive.')
  return (c * d) / w
}

export function locatingPins(input: LocatingInput): LocatingResult {
  const round = diametralClearance(input.roundHole, input.roundPin, 'Round hole', 'Round pin')
  const diamond = diametralClearance(input.diamondHole, input.diamondPin, 'Diamond hole', 'Diamond pin')
  const center = requireFinite('Center distance', input.center)
  const partTol = requireFinite('Part spacing tolerance', input.partTol, { min: 0 })
  const fixtureTol = requireFinite('Fixture spacing tolerance', input.fixtureTol, { min: 0 })
  const land = requireFinite('Diamond land', input.land, { min: 0 })
  if (!(center > 0)) throw new Error('Center distance must be positive.')
  const mismatch = partTol + fixtureTol
  const landMax = allowableLand(diamond.min, diamond.pinMmc, mismatch)
  const mismatchCapacity = diamond.min > 0 && land > 0 ? mismatchForLand(diamond.min, diamond.pinMmc, land) : 0
  const clearanceRequired = diamond.pinMmc > 0 ? (land * mismatch) / diamond.pinMmc : Number.POSITIVE_INFINITY
  const roundEnters = round.min > 0
  const diamondEnters = diamond.min > 0
  const landOk = diamondEnters && (landMax === Number.POSITIVE_INFINITY || land <= landMax * (1 + 1e-9) + 1e-15)
  const half = diamond.max > 0 ? diamond.max / 2 : 0
  const angleEach = Math.atan2(half, center)
  let shear: LocatingResult['shear'] = null
  if (input.load != null && input.allowableShear != null) {
    const load = requireFinite('Lateral load', input.load, { min: 0 })
    const allowable = requireFinite('Shear allowable', input.allowableShear)
    if (!(allowable > 0)) throw new Error('Shear allowable must be positive.')
    const area = (Math.PI * round.pinMin ** 2) / 4
    const stress = load === 0 ? 0 : load / area
    shear = { area, stress, capacity: allowable * area, factor: stress === 0 ? Number.POSITIVE_INFINITY : allowable / stress }
  }
  let press: LocatingResult['press'] = null
  if (input.press) {
    const pin = requireFinite('Press pin', input.press.pin)
    const hole = requireFinite('Plate hole', input.press.hole)
    const length = requireFinite('Engagement', input.press.length)
    if (!(pin > 0) || !(hole > 0) || !(length > 0)) throw new Error('Press diameter, hole, and engagement must be positive.')
    const interference = pin - hole
    if (interference > 0) {
      const outer = input.press.plateOuter != null && input.press.plateOuter > pin ? input.press.plateOuter : pin * 10
      const fit = pressFit({
        diameter: pin,
        hubOuter: outer,
        shaftInner: 0,
        interference,
        length,
        modulusShaft: input.press.modulus,
        modulusHub: input.press.modulus,
        poissonShaft: input.press.poisson,
        poissonHub: input.press.poisson,
        friction: input.press.friction,
      })
      press = { interference, pressure: fit.pressure, axial: fit.axial, hoop: fit.hubHoop }
    } else {
      press = { interference, pressure: 0, axial: 0, hoop: 0 }
    }
  }
  return {
    roundMin: round.min,
    roundMax: round.max,
    float: round.max > 0 ? round.max / 2 : 0,
    diamondMin: diamond.min,
    diamondMax: diamond.max,
    diamondPinMmc: diamond.pinMmc,
    mismatch,
    landMax,
    mismatchCapacity,
    clearanceRequired,
    roundEnters,
    diamondEnters,
    landOk,
    assembles: roundEnters && diamondEnters && landOk,
    angleEach,
    angleTotal: 2 * angleEach,
    shear,
    press,
  }
}
