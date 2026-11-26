import { describe, expect, it } from 'vitest'
import { invertScalar } from '@/lib/invert'
import { allowableLand, locatingPins, mismatchForLand, type SizeBand } from '@/lib/machine/locating'
import { pressFit } from '@/lib/machine/pressfit'
import { searchBench } from '@/lib/search'

const mm = (value: number) => value / 1000

const hole = (nominal: number, plus: number, minus = 0): SizeBand => ({ nominal: mm(nominal), plus: mm(plus), minus: mm(minus) })
const pin = (nominal: number, plus: number, minus: number): SizeBand => ({ nominal: mm(nominal), plus: mm(plus), minus: mm(minus) })

/** 8 mm hole +0.015/0, round pin 7.990 +0/−0.009, diamond pin 7.986 +0/−0.009, centers 50 ± 0.05 on the part and ± 0.02 on the fixture. */
function exampleInput(landMm = 1.2) {
  return {
    roundHole: hole(8, 0.015),
    roundPin: pin(7.99, 0, 0.009),
    diamondHole: hole(8, 0.015),
    diamondPin: pin(7.986, 0, 0.009),
    center: mm(50),
    partTol: mm(0.05),
    fixtureTol: mm(0.02),
    land: mm(landMm),
    load: 500,
    allowableShear: 200e6,
    press: null,
  }
}

function example(landMm = 1.2) {
  return locatingPins(exampleInput(landMm))
}

describe('locating pins', () => {
  it('matches the clearance, float, and Carr Lane land w = C d / V', () => {
    const result = example()
    expect(result.roundMin * 1000).toBeCloseTo(0.01, 6)
    expect(result.roundMax * 1000).toBeCloseTo(0.034, 6)
    expect(result.float * 1000).toBeCloseTo(0.017, 6)
    expect(result.diamondMin * 1000).toBeCloseTo(0.014, 6)
    expect(result.mismatch * 1000).toBeCloseTo(0.07, 6)
    expect(result.landMax * 1000).toBeCloseTo(1.5972, 4)
    expect(result.assembles).toBe(true)
    expect(result.angleEach).toBeCloseTo(Math.atan2(0.000019, 0.05), 8)
    expect(result.angleTotal).toBeCloseTo(2 * result.angleEach, 8)
    const area = (Math.PI * mm(7.981) ** 2) / 4
    expect(result.shear?.stress).toBeCloseTo(500 / area, 0)
    expect(result.shear?.factor).toBeGreaterThan(1)
  })

  it('refuses a land wider than C d / V and a pin that does not enter', () => {
    expect(example(3).assembles).toBe(false)
    expect(example(3).landOk).toBe(false)
    const tight = locatingPins({
      ...exampleInput(),
      roundHole: hole(8, 0),
      roundPin: pin(8.01, 0, 0),
      load: null,
      allowableShear: null,
    })
    expect(tight.roundEnters).toBe(false)
    expect(tight.assembles).toBe(false)
    expect(tight.shear).toBeNull()
  })

  it('round-trips the land formula when solving for the mismatch', () => {
    const clearance = mm(0.014)
    const diameter = mm(7.986)
    const mismatch = mm(0.07)
    const land = allowableLand(clearance, diameter, mismatch)
    expect(land * 1000).toBeCloseTo(1.5972, 4)
    expect(mismatchForLand(clearance, diameter, land)).toBeCloseTo(mismatch, 8)
    const solved = invertScalar((guess) => allowableLand(clearance, diameter, guess), land, mismatch * 1.35, { min: mm(0.001), max: mm(5) })
    expect(solved).toBeCloseTo(mismatch, 6)
  })

  it('uses the Lamé press fit when the pin is pressed into the plate', () => {
    const result = locatingPins({
      ...exampleInput(),
      press: { pin: mm(8.02), hole: mm(8), length: mm(12), plateOuter: mm(40), modulus: 200e9, poisson: 0.29, friction: 0.12 },
    })
    const fit = pressFit({
      diameter: mm(8.02),
      hubOuter: mm(40),
      shaftInner: 0,
      interference: mm(0.02),
      length: mm(12),
      modulusShaft: 200e9,
      modulusHub: 200e9,
      poissonShaft: 0.29,
      poissonHub: 0.29,
      friction: 0.12,
    })
    expect(result.press?.pressure).toBeCloseTo(fit.pressure, 0)
    expect(result.press?.axial).toBeCloseTo(fit.axial, 0)
  })

  it('is findable as a dowel, a diamond pin, and a relieved pin', () => {
    for (const query of ['dowel', 'locating pin', 'diamond pin', 'relieved pin', '2-pin locating']) {
      expect(searchBench(query).some((hit) => hit.group === 'Calculators' && hit.id === 'locating'), query).toBe(true)
    }
  })
})
