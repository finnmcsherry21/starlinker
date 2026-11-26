import { describe, expect, it } from 'vitest'
import { EQUATIONS } from '@/data/equations'
import { diameterFromTorque, nutFactorFromTorque, preloadFromTorque, torqueFromPreload } from '@/lib/bolts'
import { columnBuckling, lengthForCriticalLoad } from '@/lib/buckling'
import { beamAnalysis, beamLengthForDeflection, beamLoadForDeflection } from '@/lib/beams'
import { massForFrequency, sdofFrequency, stiffnessForFrequency } from '@/lib/dynamics'
import { invertInput } from '@/lib/invert'
import { loadForLife, ratingForLife, ratingLifeMillion } from '@/lib/machine/bearing'
import { interferenceForPressure, pressFit } from '@/lib/machine/pressfit'
import { filletForceForShear, filletLegForShear, filletShear } from '@/lib/machine/weld'
import { availableForTakt, demandForTakt, qualityForOee, taktAndOee } from '@/lib/oee'
import { boreForExtendForce, extendForce } from '@/lib/pneumatics'
import { coilsForRate, springRate, wireForRate } from '@/lib/springs'
import { axialForceForStress, axialStress, bendingStress, momentForBendingStress } from '@/lib/stress'
import { deGoodmanDiameter, deGoodmanFactor } from '@/lib/machine/shaft'
import { alphaForExpansion, freeExpansion, lengthForExpansion, temperatureForExpansion } from '@/lib/thermal'
import { parseToSi } from '@/lib/units'

const round = (actual: number, expected: number) => expect(actual).toBeCloseTo(expected, 6)

describe('solve-for round trips', () => {
  it('bolt torque T = K F d recovers preload, torque, nut factor, and diameter', () => {
    const torque = 120
    const nut = 0.2
    const diameter = 0.012
    const preload = preloadFromTorque(torque, nut, diameter)
    round(torqueFromPreload(preload, nut, diameter), torque)
    round(nutFactorFromTorque(torque, preload, diameter), nut)
    round(diameterFromTorque(torque, nut, preload), diameter)
    round(preloadFromTorque(torqueFromPreload(preload, nut, diameter), nut, diameter), preload)
  })

  it('cantilever deflection recovers the load and the span', () => {
    const input = { caseId: 'cantilever-point' as const, length: 0.5, load: 200, flexuralRigidity: 2e4 }
    const deflection = beamAnalysis(input).deflectionMax
    const load = beamLoadForDeflection(input, deflection)
    round(load, input.load)
    round(beamAnalysis({ ...input, load }).deflectionMax, deflection)
    const length = beamLengthForDeflection(input, deflection)
    round(length, input.length)
    round(beamAnalysis({ ...input, length }).deflectionMax, deflection)
  })

  it('axial stress and bending stress recover the force and the moment', () => {
    const stress = axialStress(5000, 1e-4)
    round(axialForceForStress(stress, 1e-4), 5000)
    round(axialStress(axialForceForStress(stress, 1e-4), 1e-4), stress)
    const bending = bendingStress(40, 0.01, 2e-8)
    const moment = momentForBendingStress(bending, 0.01, 2e-8)
    round(moment, 40)
    round(bendingStress(moment, 0.01, 2e-8), bending)
  })

  it('free expansion recovers temperature, length, and the expansion coefficient', () => {
    const growth = freeExpansion(23e-6, 0.4, 25)
    round(temperatureForExpansion(23e-6, 0.4, growth), 25)
    round(lengthForExpansion(23e-6, 25, growth), 0.4)
    round(alphaForExpansion(0.4, 25, growth), 23e-6)
    round(freeExpansion(alphaForExpansion(0.4, 25, growth), lengthForExpansion(23e-6, 25, growth), temperatureForExpansion(23e-6, 0.4, growth)), growth)
  })

  it('takt and OEE recover demand, available time, and quality', () => {
    const result = taktAndOee({
      availableMinutes: 450,
      demand: 450,
      plannedMinutes: 480,
      runMinutes: 432,
      idealSeconds: 60,
      measuredSeconds: null,
      totalCount: 400,
      goodCount: 396,
    })
    expect(result.taktSeconds).toBeCloseTo(60, 6)
    round(demandForTakt(450, result.taktSeconds), 450)
    round(availableForTakt(450, result.taktSeconds), 450)
    round(qualityForOee(result.availability, result.performance, result.oee), result.quality)
  })

  it('press-fit pressure and interference recover each other', () => {
    const input = {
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
    }
    const fit = pressFit(input)
    const interference = interferenceForPressure({ ...input, pressure: fit.pressure })
    round(interference, input.interference)
    round(pressFit({ ...input, interference }).pressure, fit.pressure)
  })

  it('bearing life, rating, and load recover one another', () => {
    const life = ratingLifeMillion(10_000, 2_000, 3)
    round(ratingForLife(2_000, life, 3), 10_000)
    round(loadForLife(10_000, life, 3), 2_000)
    round(ratingLifeMillion(ratingForLife(2_000, life, 3), loadForLife(10_000, life, 3), 3), life)
  })

  it('Shigley Problem 7-1 diameter and factor recover each other', () => {
    const loads = {
      momentAlt: 70, momentMean: 55, torqueAlt: 45, torqueMean: 35,
      kf: 2.2, kfs: 1.8, endurance: 210e6, ultimate: 700e6,
    }
    const diameter = deGoodmanDiameter({ ...loads, factor: 2 })
    round(deGoodmanFactor({ ...loads, diameter }), 2)
    round(deGoodmanDiameter({ ...loads, factor: deGoodmanFactor({ ...loads, diameter }) }), diameter)
  })

  it('fillet leg and force recover the shear stress', () => {
    const shear = filletShear(10_000, 0.006, 0.08).shear
    const leg = filletLegForShear(10_000, 0.08, shear)
    round(leg, 0.006)
    round(filletForceForShear(leg, 0.08, shear), 10_000)
    round(filletShear(filletForceForShear(0.006, 0.08, shear), 0.006, 0.08).shear, shear)
  })

  it('spring rate recovers the coils and the wire', () => {
    const rate = springRate(79e9, 0.002, 0.016, 10)
    round(coilsForRate(79e9, 0.002, 0.016, rate), 10)
    round(wireForRate(79e9, 0.016, 10, rate), 0.002)
    round(springRate(79e9, wireForRate(79e9, 0.016, 10, rate), 0.016, coilsForRate(79e9, 0.002, 0.016, rate)), rate)
  })

  it('column length recovers the critical load, and a bore recovers the extend force', () => {
    const column = {
      modulus: 200e9,
      inertia: 1e-8,
      area: 2e-4,
      kFactor: 1,
      yieldStrength: 250e6,
      length: 0.8,
      applied: 1000,
    }
    const critical = columnBuckling(column).criticalLoad
    const length = lengthForCriticalLoad(column, critical, column.length)
    round(length, column.length)
    expect(columnBuckling({ ...column, length }).criticalLoad).toBeCloseTo(critical, 0)
    const force = extendForce(6e5, 0.05, 0.85)
    const bore = boreForExtendForce(6e5, 0.85, force)
    round(bore, 0.05)
    round(extendForce(6e5, bore, 0.85), force)
  })

  it('natural frequency recovers the mass and the stiffness', () => {
    const hertz = sdofFrequency(1000, 1).hertz
    round(massForFrequency(1000, hertz), 1)
    round(stiffnessForFrequency(1, hertz), 1000)
    round(sdofFrequency(stiffnessForFrequency(1, hertz), massForFrequency(1000, hertz)).hertz, hertz)
  })

  it('every generic equation recovers each input that moves the first output', () => {
    const generic = EQUATIONS.filter((equation) => equation.generic)
    expect(generic.length).toBeGreaterThan(10)
    for (const equation of generic) {
      const block = equation.generic
      if (!block) continue
      const inputs: Record<string, number> = {}
      for (const field of block.inputs) inputs[field.id] = parseToSi(field.defaultValue, field.dimension).si
      const output = block.outputs[0]
      if (!output) continue
      const target = block.solve(inputs)[output.id]
      if (target == null || !Number.isFinite(target)) continue
      for (const field of block.inputs) {
        const base = inputs[field.id]
        if (!Number.isFinite(base) || base === 0) continue
        const moved = block.solve({ ...inputs, [field.id]: base * 1.01 })[output.id]
        if (moved == null || !Number.isFinite(moved) || Math.abs(moved - target) / Math.max(Math.abs(target), 1e-12) < 1e-6) continue
        let recovered = base
        try {
          recovered = invertInput(block.solve, { ...inputs, [field.id]: base * 1.35 }, field.id, output.id, target)
        } catch (error) {
          throw new Error(`${equation.id} ${field.id}: ${error instanceof Error ? error.message : 'fail'}`)
        }
        const inputScale = Math.max(Math.abs(base), 1e-15)
        expect(Math.abs(recovered - base) / inputScale, `${equation.id} ${field.id}`).toBeLessThan(1e-3)
        const again = block.solve({ ...inputs, [field.id]: recovered })[output.id] ?? Number.NaN
        const outputScale = Math.max(Math.abs(target), 1e-15)
        expect(Math.abs(again - target) / outputScale, `${equation.id} ${field.id} output`).toBeLessThan(1e-3)
      }
    }
  })
})
