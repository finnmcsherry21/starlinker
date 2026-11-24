import { describe, expect, it } from 'vitest'
import { openBelt } from '@/lib/drives'
import { airConsumption, cupDiameterForForce, vacuumGrip } from '@/lib/machine/air'
import { screwBuckling, screwCriticalRpm, screwDnRpm, screwLife, screwMaxSpan, screwStiffness } from '@/lib/machine/ballscrew'
import { lineBalance } from '@/lib/machine/balance'
import { blockEquivalent, lifeHours, linearLifeKm, ratingForLife, ratingLifeMillion, staticFactor } from '@/lib/machine/bearing'
import { ellipticalHoleKt, fatigueNotch, holeTensionKt, shoulderBendingKt, shoulderTorsionKts } from '@/lib/machine/concentration'
import { processCost } from '@/lib/machine/cost'
import { generalToleranceMm, isoFit, itToleranceUm } from '@/lib/machine/fits'
import { clampForce, diamondLand, hertzSphere, locatingCount, simplySupportedPlate, veeNormal } from '@/lib/machine/fixture'
import { gageRange } from '@/lib/machine/gage'
import { positionBonus } from '@/lib/machine/gdt'
import { monteCarloStack } from '@/lib/machine/montecarlo'
import { nioshLift } from '@/lib/machine/niosh'
import { boltPattern, metricTapDrill } from '@/lib/machine/pattern'
import { assemblyTemperature, interferenceForPressure, pressFit } from '@/lib/machine/pressfit'
import { liftingLug, requiredPerformance } from '@/lib/machine/safety'
import { keyStress, shaftFatigue, solveShaftDiameter } from '@/lib/machine/shaft'
import { capability, sigmaForCpk } from '@/lib/machine/spc'
import { traceStack } from '@/lib/machine/trace'
import { adhesiveShear, bracketWeld, filletShear } from '@/lib/machine/weld'
import { stackShares } from '@/lib/stack'

describe('ISO 286 and ISO 2768', () => {
  it('matches the 25 mm preferred fits', () => {
    expect(itToleranceUm(25, 7)).toBe(21)
    expect(itToleranceUm(25, 6)).toBe(13)
    const clearance = isoFit(25, 7, 'g', 6)
    expect(clearance.hole.upperMm).toBeCloseTo(25.021, 6)
    expect(clearance.hole.lowerMm).toBeCloseTo(25, 6)
    expect(clearance.shaft.upperMm).toBeCloseTo(24.993, 6)
    expect(clearance.shaft.lowerMm).toBeCloseTo(24.98, 6)
    expect(clearance.kind).toBe('clearance')
    expect(clearance.minClearanceMm).toBeCloseTo(0.007, 6)

    const transition = isoFit(25, 7, 'k', 6)
    expect(transition.shaft.lowerMm).toBeCloseTo(25.002, 6)
    expect(transition.shaft.upperMm).toBeCloseTo(25.015, 6)
    expect(transition.kind).toBe('transition')

    const press = isoFit(25, 7, 'p', 6)
    expect(press.shaft.lowerMm).toBeCloseTo(25.022, 6)
    expect(press.shaft.upperMm).toBeCloseTo(25.035, 6)
    expect(press.kind).toBe('interference')
    expect(press.minClearanceMm).toBeCloseTo(-0.035, 6)

    const slip = isoFit(25, 7, 'h', 6)
    expect(slip.shaft.upperMm).toBeCloseTo(25, 6)
    expect(slip.shaft.lowerMm).toBeCloseTo(24.987, 6)
    expect(slip.kind).toBe('clearance')
  })

  it('matches 10 mm H7/g6 and a 50 mm medium general tolerance', () => {
    const fit = isoFit(10, 7, 'g', 6)
    expect(fit.hole.upperMm).toBeCloseTo(10.015, 6)
    expect(fit.shaft.upperMm).toBeCloseTo(9.995, 6)
    expect(fit.shaft.lowerMm).toBeCloseTo(9.986, 6)
    expect(generalToleranceMm(50, 'm')).toBeCloseTo(0.3, 6)
    expect(generalToleranceMm(25, 'm')).toBeCloseTo(0.2, 6)
  })
})

describe('press fit', () => {
  it('returns the Lamé pressure, hoop, and torque for a solid steel pair', () => {
    const result = pressFit({
      diameter: 0.05,
      hubOuter: 0.1,
      shaftInner: 0,
      interference: 5e-5,
      length: 0.04,
      modulusShaft: 2e11,
      modulusHub: 2e11,
      poissonShaft: 0.3,
      poissonHub: 0.3,
      friction: 0.15,
    })
    expect(result.pressure).toBeCloseTo(75e6, 0)
    expect(result.hubHoop).toBeCloseTo(125e6, 0)
    expect(result.torque).toBeCloseTo(1767.15, 0)
    const back = interferenceForPressure({
      diameter: 0.05,
      hubOuter: 0.1,
      shaftInner: 0,
      modulusShaft: 2e11,
      modulusHub: 2e11,
      poissonShaft: 0.3,
      poissonHub: 0.3,
      pressure: result.pressure,
    })
    expect(back).toBeCloseTo(5e-5, 8)
    expect(assemblyTemperature(0.05, 5e-5, 23e-6, 0)).toBeCloseTo(5e-5 / (23e-6 * 0.05), 6)
  })
})

describe('bearing and ballscrew life', () => {
  it('turns a 5:1 ball load into 125 million revolutions and 2083 hours', () => {
    const life = ratingLifeMillion(10_000, 2_000, 3)
    expect(life).toBeCloseTo(125, 8)
    expect(lifeHours(life, 1000)).toBeCloseTo(2083.333, 2)
    expect(ratingForLife(2000, 125, 3)).toBeCloseTo(10_000, 6)
    expect(linearLifeKm(20_000, 5_000, 3, 50)).toBeCloseTo(3200, 6)
    expect(staticFactor(10_000, 2_000)).toBeCloseTo(5, 8)
  })

  it('shares radial load and moment across a four-block carriage', () => {
    const load = blockEquivalent({
      radial: 2000,
      momentA: 50,
      momentB: 0,
      momentC: 0,
      blocks: 4,
      spanA: 0.2,
      spanB: 0.15,
      spanC: 0.2,
      blocksOnA: 2,
      blocksOnB: 2,
      blocksOnC: 2,
    })
    expect(load).toBeCloseTo(625, 6)
  })

  it('uses the THK permissible-speed factors without applying 0.8 twice', () => {
    const speed = screwCriticalRpm(0.02, 1, 'fixed-supported')
    expect(speed.permissibleRpm).toBeCloseTo(3020, 6)
    expect(speed.resonanceRpm).toBeCloseTo(3775, 6)
    expect(screwDnRpm(0.02, 50_000)).toBeCloseTo(2500, 6)
    expect(screwMaxSpan(0.02, 3020, 'fixed-supported')).toBeCloseTo(1, 6)
    const life = screwLife(5000, 1000, 1000)
    expect(life.millionRevs).toBeCloseTo(125, 6)
    const column = screwBuckling(0.02, 1, 'supported-supported', 2.06e11, 2)
    expect(column.critical).toBeCloseTo(15968, -1)
    expect(column.allowable).toBeCloseTo(column.critical / 2, 4)
    expect(screwStiffness(0.02, 1, 2.06e11)).toBeGreaterThan(6e7)
  })
})

describe('shaft, concentration, weld, and bolt pattern', () => {
  it('reads the published shoulder and hole factors', () => {
    expect(shoulderBendingKt(0.04, 0.032, 0.002)).toBeCloseTo(1.88, 2)
    expect(shoulderTorsionKts(0.04, 0.032, 0.002)).toBeCloseTo(1.51, 2)
    expect(holeTensionKt(0)).toBeCloseTo(3, 8)
    expect(holeTensionKt(0.3)).toBeCloseTo(2.35, 2)
    expect(ellipticalHoleKt(2, 1)).toBeCloseTo(5, 8)
    const notch = fatigueNotch(3, 0.005, 600e6)
    expect(notch.q).toBeGreaterThan(0.5)
    expect(notch.q).toBeLessThan(1)
    expect(notch.kf).toBeCloseTo(1 + notch.q * 2, 8)
  })

  it('gives a Goodman factor above 2 for a modest rotating shaft', () => {
    const result = shaftFatigue({
      diameter: 0.025,
      momentAlt: 80,
      momentMean: 0,
      torqueAlt: 0,
      torqueMean: 60,
      ultimate: 600e6,
      yield: 400e6,
      surface: 'machined',
      reliability: '99',
      kf: 1,
      kfs: 1,
    })
    expect(result.ka).toBeCloseTo(4.51 * 600 ** -0.265, 3)
    expect(result.goodman).toBeGreaterThan(2)
    expect(result.goodman).toBeLessThan(4)
    const solved = solveShaftDiameter(
      {
        momentAlt: 80,
        momentMean: 0,
        torqueAlt: 0,
        torqueMean: 60,
        ultimate: 600e6,
        yield: 400e6,
        surface: 'machined',
        reliability: '99',
        kf: 1,
        kfs: 1,
      },
      'goodman',
      2,
    )
    expect(solved).toBeLessThan(0.025)
    const key = keyStress(60, 0.025, 0.006, 0.006, 0.02)
    expect(key.shear).toBeCloseTo((2 * 60) / (0.025 * 0.006 * 0.02), 6)
  })

  it('sizes a fillet throat and keeps a bolt pattern in equilibrium', () => {
    const weld = filletShear(10_000, 0.006, 0.1)
    expect(weld.throat).toBeCloseTo(0.004242, 5)
    expect(weld.shear / 1e6).toBeCloseTo(23.57, 1)
    expect(adhesiveShear(500, 0.025, 0.02)).toBeCloseTo(1e6, 0)
    const group = bracketWeld({ force: 5000, eccentricity: 0.05, length: 0.08, spacing: 0.06, leg: 0.006 })
    expect(group.shear).toBeGreaterThan(group.primary)

    const bolts = boltPattern(
      [
        { x: 0.03, y: 0.03 },
        { x: 0.03, y: -0.03 },
        { x: -0.03, y: 0.03 },
        { x: -0.03, y: -0.03 },
      ],
      0,
      4000,
      400,
    )
    const sumX = bolts.bolts.reduce((sum, bolt) => sum + bolt.fx, 0)
    const sumY = bolts.bolts.reduce((sum, bolt) => sum + bolt.fy, 0)
    const moment = bolts.bolts.reduce((sum, bolt) => sum + (bolt.x * bolt.fy - bolt.y * bolt.fx), 0)
    expect(sumX).toBeCloseTo(0, 6)
    expect(sumY).toBeCloseTo(4000, 4)
    expect(moment).toBeCloseTo(400, 4)
    expect(bolts.max).toBeGreaterThan(1000)
    expect(metricTapDrill(0.008, 0.00125).exact).toBeCloseTo(0.00675, 8)
    expect(metricTapDrill(0.008, 0.00125).shop).toBeCloseTo(0.0068, 8)
  })
})

describe('air, vacuum, plates, Hertz, and fixtures', () => {
  it('expands cylinder volume to free air', () => {
    const bore = 0.05
    const stroke = 0.1
    const extend = (Math.PI * bore ** 2 * stroke) / 4
    const result = airConsumption({
      bore,
      rod: 0.02,
      stroke,
      gaugePressure: 6e5,
      cyclesPerMinute: 30,
      doubleActing: false,
    })
    expect(result.freeAirPerCycle).toBeCloseTo(extend * (7.01325e5 / 101325), 6)
    expect(result.litresPerMinute).toBeCloseTo(result.freeAirPerCycle * 30 * 1000, 4)
  })

  it('asks for two cups on a fast horizontal lift', () => {
    const grip = vacuumGrip({
      deltaPressure: 70_000,
      cupDiameter: 0.03,
      efficiency: 1,
      cups: 2,
      mass: 2,
      acceleration: 5,
      safetyFactor: 2,
      friction: 0.5,
      orientation: 'lift',
    })
    expect(grip.cupForce).toBeCloseTo(70_000 * Math.PI * 0.015 ** 2, 3)
    expect(grip.required).toBeCloseTo(2 * (9.80665 + 5) * 2, 4)
    expect(grip.available).toBeGreaterThan(grip.required)
    const diameter = cupDiameterForForce(grip.cupForce, 70_000, 1)
    expect(diameter).toBeCloseTo(0.03, 6)
  })

  it('uses the square-plate coefficients and a sphere contact', () => {
    const plate = simplySupportedPlate(1000, 0.2, 0.2, 0.006, 69e9)
    expect(plate.alpha).toBeCloseTo(0.0444, 6)
    expect(plate.deflection).toBeCloseTo((0.0444 * 1000 * 0.2 ** 4) / (69e9 * 0.006 ** 3), 10)
    const contact = hertzSphere(100, 0.01, 0.01, 200e9, 0.3, 200e9, 0.3)
    const eStar = 1 / (2 * (1 - 0.3 ** 2) / 200e9)
    const radius = 0.005
    const a = (3 * 100 * radius / (4 * eStar)) ** (1 / 3)
    expect(contact.contactRadius).toBeCloseTo(a, 8)
    expect(contact.peakPressure).toBeCloseTo((1.5 * 100) / (Math.PI * a ** 2), 0)
  })

  it('checks 3-2-1, a diamond pin, and clamp force', () => {
    expect(locatingCount(3, 2, 1).deterministic).toBe(true)
    expect(locatingCount(4, 2, 1).deterministic).toBe(false)
    expect(diamondLand(0.00002, 0.008, 0.0001)).toBeCloseTo(0.0016, 8)
    expect(veeNormal(300)).toBeCloseTo(300 / (3 * Math.SQRT2), 6)
    expect(clampForce(500, 0.2, 2, 'friction')).toBeCloseTo(5000, 6)
  })
})

describe('capability, safety, and the project links', () => {
  it('computes Cpk for a short centered sample and the sigma a target allows', () => {
    const study = capability([9.8, 9.9, 10, 10.1, 10.2], 10.5, 9.5)
    const sigma = Math.sqrt(0.1 / 4)
    expect(study.mean).toBeCloseTo(10, 8)
    expect(study.sigma).toBeCloseTo(sigma, 8)
    expect(study.cpk).toBeCloseTo(0.5 / (3 * sigma), 6)
    expect(study.warnings[0]).toMatch(/30/)
    expect(sigmaForCpk(10, 10.5, 9.5, 1.33)).toBeCloseTo(0.5 / (3 * 1.33), 6)
  })

  it('walks the ISO 13849 graph and a lug', () => {
    expect(requiredPerformance('S1', 'F1', 'P1')).toBe('a')
    expect(requiredPerformance('S1', 'F2', 'P2')).toBe('c')
    expect(requiredPerformance('S2', 'F1', 'P2')).toBe('d')
    expect(requiredPerformance('S2', 'F2', 'P2')).toBe('e')
    const lug = liftingLug({ load: 5000, width: 0.06, thickness: 0.01, hole: 0.02, edge: 0.025, yieldStrength: 250e6 })
    expect(lug.tension).toBeCloseTo(12.5e6, 0)
    expect(lug.bearing).toBeCloseTo(25e6, 0)
    expect(lug.shear).toBeCloseTo(5000 / (2 * 0.015 * 0.01), 0)
    expect(lug.factor).toBeGreaterThan(3)
  })

  it('fails RSS with no Cpk and passes it when the study clears 1.33', () => {
    expect(traceStack({ governing: 'rss', assumedCpk: 1.33, measuredCpk: null }).tone).toBe('fail')
    expect(traceStack({ governing: 'rss', assumedCpk: 1.33, measuredCpk: 1.1 }).tone).toBe('fail')
    expect(traceStack({ governing: 'rss', assumedCpk: 1.33, measuredCpk: 1.5 }).tone).toBe('pass')
    expect(traceStack({ governing: 'worst', assumedCpk: 1.33, measuredCpk: null }).tone).toBe('na')
    const shares = stackShares([
      { name: 'a', nominal: 1, tolerance: 0.1, direction: 1 },
      { name: 'b', nominal: 1, tolerance: 0.05, direction: 1 },
    ])
    expect(shares[0]?.share).toBeCloseTo(0.01 / 0.0125, 6)
  })
})

describe('follow-on checks', () => {
  it('returns the NIOSH load constant when every multiplier is 1', () => {
    const ideal = nioshLift({
      horizontal: 0.25,
      vertical: 0.75,
      travel: 0.25,
      asymmetry: 0,
      liftsPerMinute: 0.2,
      duration: '1',
      coupling: 'good',
      loadKg: 23,
    })
    expect(ideal.rwl).toBeCloseTo(23, 6)
    expect(ideal.li).toBeCloseTo(1, 6)
    const closer = nioshLift({ ...{
      horizontal: 0.3,
      vertical: 0.75,
      travel: 0.25,
      asymmetry: 0,
      liftsPerMinute: 0.2,
      duration: '1',
      coupling: 'good',
      loadKg: 19.1667,
    } })
    expect(closer.rwl).toBeCloseTo(23 * 25 / 30, 4)
  })

  it('packs three 10 s tasks into three stations when takt is 15 s', () => {
    const line = lineBalance(
      [
        { name: 'load', seconds: 10 },
        { name: 'clamp', seconds: 10 },
        { name: 'check', seconds: 10 },
      ],
      15,
    )
    expect(line.minimumStations).toBe(2)
    expect(line.stations).toHaveLength(3)
    expect(line.efficiency).toBeCloseTo(30 / 45, 6)
  })

  it('keeps a seeded stack draw stable and near the uniform width', () => {
    const rows = [
      { name: 'a', nominal: 10, tolerance: 0.1, direction: 1 as const },
      { name: 'b', nominal: 2, tolerance: 0.05, direction: -1 as const },
    ]
    const first = monteCarloStack(rows, 4000, 7, 'uniform')
    const second = monteCarloStack(rows, 4000, 7, 'uniform')
    expect(first.mean).toBeCloseTo(second.mean, 8)
    expect(first.mean).toBeCloseTo(8, 1)
    const expected = Math.sqrt((0.1 ** 2 + 0.05 ** 2) / 3)
    expect(first.std).toBeCloseTo(expected, 2)
  })

  it('prices a make against a buy and measures an open belt', () => {
    const cost = processCost({ massKg: 2, materialPerKg: 5, minutes: 30, shopPerHour: 60, buyPrice: 80 })
    expect(cost.make).toBeCloseTo(40, 6)
    expect(cost.cheaper).toBe('make')
    const belt = openBelt(0.5, 0.1, 0.04)
    expect(belt.length).toBeCloseTo(1 + (Math.PI * 0.14) / 2 + 0.0036 / 2, 6)
    expect(positionBonus('hole', 0.01, 0.0102)).toBeCloseTo(0.0002, 8)
  })

  it('reports equipment variation from the average range', () => {
    const study = gageRange(
      [
        [[1, 1.1], [2, 2.1]],
        [[1.2, 1.3], [2.2, 2.3]],
      ],
      1,
    )
    expect(study.ev).toBeCloseTo(0.1 * 0.8862, 6)
    expect(study.percentTolerance).toBeGreaterThan(30)
  })
})
