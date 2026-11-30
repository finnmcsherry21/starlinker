import { describe, expect, it } from 'vitest'
import { searchBench } from '@/lib/search'
import {
  bendAllowance,
  bendDeduction,
  flatFromOutside,
  gaugeThickness,
  kFromAllowance,
  kFromMeasuredFlat,
  minInsideRadius,
  outsideSetback,
} from '@/lib/machine/sheetmetal'
import { buildWorkedReport } from '@/lib/worked/builders'

/** 90°, R = 2 mm, T = 1.5 mm, K = 0.40. BA = (π/2)·2.6 mm. */
const ANGLE = 90
const RADIUS = 0.002
const THICKNESS = 0.0015
const K = 0.4
const BA = (Math.PI / 2) * (RADIUS + K * THICKNESS)

/**
 * Public shop-standard bend, the same formulas as ShincoFab's worked example
 * "1.5 mm Sheet, 90 Degree Bend" (https://shincofab.com/sheet-metal-bend-allowance-and-bend-deduction-chart/):
 * BA = (π/180)·A·(R + K·T), OSSB = tan(A/2)·(R + T), BD = 2·OSSB − BA, flat = L1 + L2 − BD.
 * A = 90°, R = T = 1.5 mm, K = 0.33, outside flanges 40 mm and 60 mm.
 * They publish BA 3.134 mm, OSSB 3.000 mm, BD 2.866 mm, flat 97.134 mm.
 */
describe('sheet metal bends', () => {
  it('matches the closed-form allowance, setback, deduction, and flat', () => {
    expect(bendAllowance(ANGLE, RADIUS, K, THICKNESS)).toBeCloseTo(BA, 12)
    expect(outsideSetback(ANGLE, RADIUS, THICKNESS)).toBeCloseTo(0.0035, 12)
    const deduction = bendDeduction(ANGLE, RADIUS, K, THICKNESS)
    expect(deduction).toBeCloseTo(0.007 - BA, 12)
    const flat = flatFromOutside(0.02, 0.03, 1, deduction)
    expect(flat).toBeCloseTo(0.05 - deduction, 12)
    expect(flat * 1000).toBeCloseTo(47.08407045, 4)
  })

  it('recovers K from the allowance and from a measured flat', () => {
    expect(kFromAllowance(BA, ANGLE, RADIUS, THICKNESS)).toBeCloseTo(K, 10)
    const deduction = bendDeduction(ANGLE, RADIUS, K, THICKNESS)
    const flat = flatFromOutside(0.02, 0.03, 1, deduction)
    const measured = kFromMeasuredFlat({ flat, flangeA: 0.02, flangeB: 0.03, angleDeg: ANGLE, radius: RADIUS, thickness: THICKNESS })
    expect(measured.k).toBeCloseTo(K, 8)
    expect(measured.allowance).toBeCloseTo(BA, 10)
  })

  it('does not treat a gauge number as the same thickness in every metal', () => {
    const steel = gaugeThickness('steel', 16)
    const aluminum = gaugeThickness('aluminum', 16)
    const galvanized = gaugeThickness('galvanized', 16)
    expect(steel).toBeCloseTo(0.0598 * 25.4, 6)
    expect(aluminum).toBeCloseTo(0.0508 * 25.4, 6)
    expect(steel).not.toBe(aluminum)
    expect(galvanized).not.toBe(steel)
  })

  it('asks for a wider radius on 6061-T6 than on 5052-H32', () => {
    expect(minInsideRadius('5052-h32', 0.002)).toBeCloseTo(0.002, 8)
    expect(minInsideRadius('6061-t6', 0.002)).toBeCloseTo(0.005, 8)
  })

  it('matches the published 1.5 mm, 90 degree shop example', () => {
    const angle = 90
    const radius = 0.0015
    const thickness = 0.0015
    const k = 0.33
    const ba = bendAllowance(angle, radius, k, thickness)
    const setback = outsideSetback(angle, radius, thickness)
    const deduction = bendDeduction(angle, radius, k, thickness)
    const flat = flatFromOutside(0.04, 0.06, 1, deduction)
    expect(ba * 1000).toBeCloseTo(3.134, 3)
    expect(setback * 1000).toBeCloseTo(3, 3)
    expect(deduction * 1000).toBeCloseTo(2.866, 3)
    expect(flat * 1000).toBeCloseTo(97.134, 3)
    const report = buildWorkedReport('sheet', {
      radius: '1.5 mm',
      thickness: '1.5 mm',
      k: '0.33',
      flangeA: '40 mm',
      flangeB: '60 mm',
    })
    const allowance = report.steps.find((step) => step.name === 'Bend allowance')
    const length = report.steps.find((step) => step.name === 'Flat length')
    expect(allowance?.value).toBeCloseTo(ba, 8)
    expect(allowance?.substituted).toContain('m')
    expect(allowance?.unit).toBe('m')
    expect(length?.value).toBeCloseTo(flat, 8)
    expect(length?.unit).toBe('m')
  })

  it('is on the worked report and in search', () => {
    const report = buildWorkedReport('sheet', {})
    const flat = report.steps.find((step) => step.name === 'Flat length')
    expect(flat?.value).toBeCloseTo(0.05 - (0.007 - BA), 8)
    expect(flat?.unit).toBe('m')
    expect(report.steps.find((step) => step.name === 'Bend allowance')?.value).toBeCloseTo(BA, 10)
    for (const query of ['sheet metal', 'bend allowance', 'k factor', 'gauge', 'press brake']) {
      expect(searchBench(query).some((hit) => hit.id === 'sheet'), query).toBe(true)
    }
  })
})
