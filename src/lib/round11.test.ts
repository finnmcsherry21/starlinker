import { describe, expect, it } from 'vitest'
import { analyzeJoint, type JointInput } from '@/lib/joint/analyze'
import { compareJointResults } from '@/lib/joint/compare'
import { ECCENTRIC_EXAMPLE } from '@/lib/joint/example'
import { thermalSweep } from '@/lib/joint/preload'
import { DEEP_GROOVE_02, ratingLifeMultiple, reliabilityInService, requiredCatalogRating, selectCatalogBearing } from '@/lib/machine/bearing'
import { basicDimension, frameCompartments } from '@/lib/machine/gdt'
import { assemblyTemperatures, pressFit } from '@/lib/machine/pressfit'
import { deGoodmanDiameter, deGoodmanFactor } from '@/lib/machine/shaft'

const LOADS = {
  momentAlt: 70,
  momentMean: 55,
  torqueAlt: 45,
  torqueMean: 35,
  kf: 2.2,
  kfs: 1.8,
  endurance: 210e6,
  ultimate: 700e6,
}

function joint(extra: Partial<JointInput>) {
  const input: JointInput = {
    bolts: [{ id: 'A', x: 0, y: 0 }],
    diameter: 0.012,
    pitch: 0.00175,
    tensileArea: 84.3e-6,
    shankArea: 113e-6,
    boltModulus: 207e9,
    boltAlpha: 12e-6,
    proof: 830e6,
    boltYield: 940e6,
    boltUltimate: 1040e6,
    layers: [
      { name: 'steel', thickness: 0.01, modulus: 207e9, yield: 370e6, ultimate: 440e6, alpha: 12e-6 },
      { name: 'aluminum', thickness: 0.01, modulus: 69e9, yield: 275e6, ultimate: 310e6, alpha: 23e-6 },
    ],
    faceDiameter: 0.018,
    holeDiameter: 0.013,
    coneHalfAngleDeg: 30,
    shankInGrip: 0.01,
    threadInGrip: 0.01,
    axial: 5000,
    shearX: 0,
    shearY: 0,
    momentZ: 0,
    momentX: 0,
    momentY: 0,
    loadPoint: null,
    limitFactor: 1,
    ultimateFactor: 1,
    preloadMode: 'nut-factor',
    torque: 80,
    nutFactor: 0.2,
    threadFriction: 0.15,
    headFriction: 0.15,
    alphaA: 1,
    embed: 0,
    deltaT: 0,
    interfaces: 1,
    friction: 0.15,
    factorYield: 1,
    factorUltimate: 1,
    factorSeparation: 1,
    threadsInShear: false,
    engagement: 0.012,
    internalYield: 275e6,
    internalUltimate: 310e6,
    bearingYield: 275e6,
    endurance: 162e6,
    threadCut: false,
    ...extra,
  }
  return analyzeJoint(input)
}

describe('thermal preload governs the margins', () => {
  it('reproduces the locked steel-aluminum thermal case, 10550 N and 9450 N', () => {
    const sweep = thermalSweep({
      layers: [
        { thickness: 0.01, alpha: 12e-6 },
        { thickness: 0.01, alpha: 23e-6 },
      ],
      boltAlpha: 12e-6,
      spring: 1e8,
      installed: 10_000,
      cold: -50,
      hot: 50,
      steps: 3,
    })
    expect(sweep.points[1]?.preload).toBeCloseTo(10_000, 6)
    expect(sweep.highest.preload).toBeCloseTo(10_550, 4)
    expect(sweep.lowest.preload).toBeCloseTo(9_450, 4)
  })

  it('Shigley and VDI mixed stack: separation follows the cold preload and yield follows the hot preload', () => {
    const cold = joint({ deltaT: -50 })
    const hot = joint({ deltaT: 50 })
    const ranged = joint({ deltaT: 400, thermalRange: { cold: -50, hot: 50, steps: 3 } })
    expect(ranged.governing?.separationAt).toBe(-50)
    expect(ranged.governing?.stressAt).toBe(50)
    expect(ranged.bolts[0]?.separationFactor).toBeCloseTo(cold.bolts[0]?.separationFactor ?? 0, 6)
    expect(ranged.bolts[0]?.yieldFactor).toBeCloseTo(hot.bolts[0]?.yieldFactor ?? 0, 6)
    expect(ranged.bolts[0]?.separationFactor ?? 0).toBeLessThan(hot.bolts[0]?.separationFactor ?? 0)
    expect(ranged.preloadMax).toBeGreaterThan(ranged.preloadMin)
  })
})

describe('joint result comparison', () => {
  it('shows stiffness, preload, and margins with the delta from the first joint', () => {
    const rows = compareJointResults([
      { name: 'High', inputs: ECCENTRIC_EXAMPLE, summary: '' },
      { name: 'Low', inputs: { ...ECCENTRIC_EXAMPLE, torque: '80 N m' }, summary: '' },
    ])
    const preload = rows.find((row) => row.key === 'preloadMax')
    const yieldMargin = rows.find((row) => row.key === 'yield')
    const stiffness = rows.find((row) => row.key === 'kb')
    expect(preload?.numbers[0]).toBeGreaterThan(preload?.numbers[1] ?? 0)
    expect(preload?.deltas[1]?.startsWith('-')).toBe(true)
    expect(preload?.worst).toBe(0)
    expect(yieldMargin?.worst).toBe(0)
    expect(stiffness?.deltas[1]).toBe('0.000')
    expect(yieldMargin?.unit).toBe('')
    expect(preload?.unit).toBe('kN')
  })
})

describe('ASME Y14.5-2018 feature control frame', () => {
  it('keeps characteristic, tolerance zone, then datum precedence, and boxes a basic dimension', () => {
    const drawn = frameCompartments({
      characteristic: 'position',
      tolerance: 0.2,
      diameterZone: true,
      toleranceModifier: 'MMC',
      datums: [
        { letter: 'A', modifier: 'RFS' },
        { letter: 'B', modifier: 'MMC' },
        { letter: 'C', modifier: 'LMC' },
      ],
    })
    expect(drawn.cells).toEqual(['⌖', '⌀ 0.2Ⓜ', 'A', 'BⓂ', 'CⓁ'])
    expect(drawn.frame).toBe('⌖ | ⌀ 0.2Ⓜ | A | BⓂ | CⓁ')
    expect(drawn.note).toMatch(/Documentation helper/)
    expect(drawn.note).toMatch(/primary, secondary, tertiary|precedence/)
    expect(basicDimension('40 mm')).toBe('[40 mm]')
  })
})

describe('Shigley shaft, bearing, and press fit', () => {
  it('Shigley 11th Problem 7-1 DE-Goodman diameter is 27.27 mm at n = 2', () => {
    const diameter = deGoodmanDiameter({ ...LOADS, factor: 2 })
    expect(diameter * 1000).toBeCloseTo(27.27, 2)
    expect(deGoodmanFactor({ ...LOADS, diameter })).toBeCloseTo(2, 6)
    expect(deGoodmanFactor({ ...LOADS, diameter: 0.02727 })).toBeCloseTo(2, 2)
  })

  it('Shigley 10th Problem 11-1 requires C10 of 24.3 kN and selects the 02-35 mm bearing', () => {
    const multiple = ratingLifeMultiple(25_000, 350)
    expect(multiple).toBeCloseTo(525, 6)
    const rating = requiredCatalogRating({
      radialLoad: 2500,
      applicationFactor: 1.2,
      lifeMultiple: multiple,
      reliability: 0.9,
    })
    expect(rating / 1000).toBeCloseTo(24.3, 1)
    const chosen = selectCatalogBearing(rating / 1000, DEEP_GROOVE_02)
    expect(chosen).toMatchObject({ boreMm: 35, c10kN: 25.5 })
    const reliability = reliabilityInService({
      catalogRating: 25_500,
      radialLoad: 2500,
      applicationFactor: 1.2,
      lifeMultiple: multiple,
    })
    expect(reliability).toBeCloseTo(0.92, 2)
  })

  it('Shigley 7th tutorial 4-17 FN4 shrink fit is 11250 psi with 18750 psi hub hoop', () => {
    const fit = pressFit({
      diameter: 1,
      hubOuter: 2,
      shaftInner: 0,
      interference: 0.001,
      length: 1,
      modulusShaft: 30e6,
      modulusHub: 30e6,
      poissonShaft: 0.292,
      poissonHub: 0.292,
      friction: 0.15,
    })
    expect(fit.pressure).toBeCloseTo(11250, 0)
    expect(fit.hubHoop).toBeCloseTo(18750, 0)
    expect(fit.shaftHoop).toBeCloseTo(-11250, 0)
    expect(fit.hubRadial).toBeCloseTo(-11250, 0)
    const tight = pressFit({ ...{
      diameter: 1, hubOuter: 2, shaftInner: 0, length: 1,
      modulusShaft: 30e6, modulusHub: 30e6, poissonShaft: 0.292, poissonHub: 0.292, friction: 0.15,
    }, interference: 0.0023 })
    expect(tight.pressure).toBeCloseTo(25875, 0)
    expect(tight.hubHoop).toBeCloseTo(43125, 0)
  })

  it('Shigley Section 3-16 hollow shaft raises the bore hoop and a softer hub lowers the pressure', () => {
    const hollow = pressFit({
      diameter: 0.05,
      hubOuter: 0.1,
      shaftInner: 0.03,
      interference: 5e-5,
      length: 0.04,
      modulusShaft: 2e11,
      modulusHub: 2e11,
      poissonShaft: 0.3,
      poissonHub: 0.3,
      friction: 0.15,
    })
    expect(hollow.pressure / 1e6).toBeCloseTo(52.747, 2)
    expect(hollow.shaftHoop / 1e6).toBeCloseTo(-164.835, 2)
    expect(Math.abs(hollow.shaftHoop)).toBeGreaterThan(hollow.hubHoop)
    const dissimilar = pressFit({
      diameter: 0.05,
      hubOuter: 0.1,
      shaftInner: 0,
      interference: 5e-5,
      length: 0.04,
      modulusShaft: 207e9,
      modulusHub: 71e9,
      poissonShaft: 0.29,
      poissonHub: 0.33,
      friction: 0.15,
    })
    expect(dissimilar.pressure / 1e6).toBeCloseTo(31.694, 2)
    expect(dissimilar.hubHoop / 1e6).toBeCloseTo(52.823, 2)
    const temperatures = assemblyTemperatures({
      diameter: 0.1,
      interference: 0.00008,
      clearance: 0.00005,
      hubAlpha: 12e-6,
      shaftAlpha: 11e-6,
    })
    expect(temperatures.hubHeat).toBeCloseTo(108.333, 2)
    expect(temperatures.shaftCool).toBeGreaterThan(temperatures.hubHeat)
  })
})
