import { describe, expect, it } from 'vitest'
import { frame2d } from '@/lib/machine/frame'
import { edgeCrackStressIntensity, parisGrowth } from '@/lib/machine/fracture'
import { armTorque, cabinetRise, carrierFill, energyChoice, indexTorque, pipeDrop } from '@/lib/machine/plantExtra'
import { rectTube, robotMoment, screeningCli, smedSplit, twoLevelEffect, weibullB10, weibullReliability } from '@/lib/machine/qualityMore'
import { xbarR } from '@/lib/machine/spc'
import { filletVolume } from '@/lib/machine/weld'
import { toleranceStack } from '@/lib/stack'

describe('the rest of the gap list', () => {
  it('keeps a symmetric stack and opens an asymmetric one on the plus side', () => {
    const symmetric = toleranceStack([{ name: 'a', nominal: 10, tolerance: 0.2, direction: 1 }])
    expect(symmetric.worst).toBeCloseTo(0.2, 8)
    expect(symmetric.worstMax - symmetric.worstMin).toBeCloseTo(0.4, 8)
    const skewed = toleranceStack([{ name: 'a', nominal: 10, tolerance: 0.2, plus: 0.3, minus: 0.1, direction: 1 }])
    expect(skewed.worstMax).toBeCloseTo(10.3, 8)
    expect(skewed.worstMin).toBeCloseTo(9.9, 8)
  })

  it('returns the cantilever tip from one beam element', () => {
    const result = frame2d(
      [
        { x: 0, y: 0, fixU: true, fixV: true, fixR: true },
        { x: 2, y: 0, fixU: false, fixV: false, fixR: false },
      ],
      [{ i: 0, j: 1, modulus: 200e9, area: 1e-3, inertia: 1e-6 }],
      [{ node: 1, fx: 0, fy: -500, moment: 0 }],
    )
    const expected = (500 * 8) / (3 * 200e9 * 1e-6)
    expect(result[1]?.uy).toBeCloseTo(-expected, 8)
    expect(result[0]?.uy).toBeCloseTo(0, 10)
  })

  it('grows an edge crack with Paris law for one step', () => {
    const stress = 100e6
    const depth = 0.001
    const intensity = edgeCrackStressIntensity(stress, depth)
    expect(intensity).toBeCloseTo(1.12 * stress * Math.sqrt(Math.PI * depth), 4)
    const coefficient = 1e-12
    const grown = parisGrowth({
      stressRange: stress,
      startDepth: depth,
      endDepth: depth + coefficient * intensity ** 3 * 500,
      coefficient,
      exponent: 3,
      cyclesPerStep: 1000,
    })
    expect(grown.cycles).toBe(1000)
  })

  it('checks carrier fill, a laminar pipe, cabinet rise, and weld volume', () => {
    expect(carrierFill([0.2, 0.2], 1).fill).toBeCloseTo(0.4, 8)
    const pipe = pipeDrop({ length: 2, diameter: 0.01, velocity: 1, density: 1.2, viscosity: 1.8e-5, roughness: 0 })
    expect(pipe.reynolds).toBeLessThan(2300)
    expect(pipe.drop).toBeCloseTo((64 / pipe.reynolds) * (2 / 0.01) * 1.2 * 0.5, 4)
    expect(cabinetRise(100, 2, 10)).toBeCloseTo(5, 8)
    expect(filletVolume(0.006, 0.1, 2)).toBeCloseTo(2 * (0.006 ** 2 / 2) * 0.1, 10)
  })

  it('sizes an arm, an index move, and a robot moment', () => {
    const arm = armTorque(2, 0.4, 9.81, 0)
    expect(arm.torque).toBeCloseTo(2 * 9.81 * 0.4, 6)
    const index = indexTorque(0.02, Math.PI / 2, 0.4)
    expect(index.alpha).toBeCloseTo((4 * (Math.PI / 2)) / 0.16, 6)
    expect(index.torque).toBeCloseTo(0.02 * index.alpha, 8)
    const robot = robotMoment(5, 0.8, 10, 1, 9.81)
    expect(robot.factor).toBeCloseTo((10 * 1) / (5 * 0.8), 6)
  })

  it('computes Weibull, a two-level effect, SMED, a tube, CLI, and an X-bar limit', () => {
    expect(weibullReliability(0, 1000, 2)).toBeCloseTo(1, 8)
    expect(weibullB10(1000, 1)).toBeCloseTo(1000 * -Math.log(0.9), 6)
    expect(twoLevelEffect([1, 3], [5, 7])).toBeCloseTo(4, 8)
    expect(smedSplit([10, 6], [4], 6).saved).toBe(6)
    const tube = rectTube(0.04, 0.04, 0.003)
    expect(tube.area).toBeCloseTo(0.04 ** 2 - 0.034 ** 2, 10)
    expect(screeningCli(0.8, 2, 0.4, 2)).toBeCloseTo(0.8 + 0.2, 8)
    const chart = xbarR([[1, 3], [2, 2]])
    expect(chart.xbar).toBeCloseTo(2, 8)
    expect(chart.ucl).toBeCloseTo(2 + 1.88 * 1, 6)
    expect(energyChoice(10, 12)).toBe('air')
  })
})
