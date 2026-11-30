import { describe, expect, it } from 'vitest'
import { openBelt } from '@/lib/drives'
import {
  beltsNeeded,
  centerFromOpenLength,
  centerFromPitches,
  chainPitches,
  chordalVariation,
  designPower,
  evenPitches,
  pitchDiameter,
  shaftLoad,
  strandsNeeded,
  STRAND_FACTORS,
  teethInMesh,
  vBeltTensions,
  CHAIN_140_HP_AT_300_RPM,
} from '@/lib/machine/beltchain'
import { searchBench } from '@/lib/search'

describe('belt and chain geometry', () => {
  it('round-trips an open belt length and its center distance', () => {
    const belt = openBelt(0.4, 0.08, 0.16)
    const back = centerFromOpenLength(belt.length, 0.08, 0.16)
    expect(back).toBeCloseTo(0.4, 8)
  })

  it('rounds Shigley’s 17-and-34 chain at 25 pitches of center up to 76 pitches', () => {
    const pitch = 0.04445
    const exact = chainPitches(25 * pitch, pitch, 17, 34)
    expect(exact).toBeGreaterThan(75.7)
    expect(exact).toBeLessThan(75.9)
    expect(evenPitches(exact).pitches).toBe(76)
    const center = centerFromPitches(76, pitch, 17, 34)
    expect(center / pitch).toBeGreaterThan(25)
    const again = chainPitches(center, pitch, 17, 34)
    expect(again).toBeLessThanOrEqual(76 + 1e-6)
    const restored = centerFromPitches(exact, pitch, 17, 34)
    expect(restored).toBeCloseTo(25 * pitch, 8)
  })

  it('reports chordal ripple and teeth in mesh', () => {
    expect(chordalVariation(17)).toBeCloseTo(1 - Math.cos(Math.PI / 17), 10)
    expect(chordalVariation(17)).toBeGreaterThan(0.015)
    expect(chordalVariation(17)).toBeLessThan(0.02)
    expect(teethInMesh(Math.PI, 30)).toBeCloseTo(15, 8)
    const geometry = openBelt(0.3, pitchDiameter(0.005, 20), pitchDiameter(0.005, 60))
    expect(teethInMesh(geometry.smallWrap, 20)).toBeLessThan(10)
    expect(teethInMesh(geometry.largeWrap, 60)).toBeGreaterThan(30)
  })
})

/**
 * Shigley, Shigley's Mechanical Engineering Design, Chapter 17.
 * Example 17-4: 10 hp with a 1.3 service factor is 13 hp, and 4.87 hp per belt needs 3 belts.
 * Example 17-5: 90 hp × 1.3 × 1.5 = 175.5 hp. One strand of No. 140 on 17 teeth at 300 rpm
 * is the published 72.2 hp, so the 2.5 multi-strand factor (3 strands) is the first that covers it.
 * A 17/34 chain whose center is 25 pitches calculates to about 75.8 pitches and is bought as 76.
 */
describe('Shigley belt and chain sizing arithmetic', () => {
  it('sizes example 17-4 as 3 belts from 10 hp, a 1.3 service factor, and 4.87 hp per belt', () => {
    const design = designPower(10, 1.3)
    expect(design).toBeCloseTo(13, 8)
    expect(beltsNeeded(design, 4.87)).toBe(3)
  })

  it('sizes example 17-5 as three strands of a 72.2 hp chain for 90 hp, 1.3 service, and 1.5 design', () => {
    const design = designPower(designPower(90, 1.3), 1.5)
    expect(design).toBeCloseTo(175.5, 8)
    expect(CHAIN_140_HP_AT_300_RPM * STRAND_FACTORS[1]).toBeLessThan(design)
    expect(CHAIN_140_HP_AT_300_RPM * STRAND_FACTORS[2]).toBeGreaterThan(design)
    expect(strandsNeeded(design, CHAIN_140_HP_AT_300_RPM)).toBe(3)
  })

  it('splits belt tension by e to the friction times wrap and sums the shaft load', () => {
    const belt = vBeltTensions({ power: 1000, speed: 10, wrap: Math.PI, friction: 0.3, massPerLength: 0 })
    const ratio = Math.exp(0.3 * Math.PI)
    expect(belt.ratio).toBeCloseTo(ratio, 8)
    expect(belt.tight - belt.slack).toBeCloseTo(100, 8)
    expect(belt.tight / belt.slack).toBeCloseTo(ratio, 8)
    expect(shaftLoad(belt.tight, belt.slack, Math.PI)).toBeCloseTo(belt.tight + belt.slack, 6)
  })
})

describe('belt and chain search', () => {
  it('is findable as a timing belt, a V-belt, a roller chain, or an HTD drive', () => {
    for (const query of ['belt', 'chain', 'timing belt', 'v-belt', 'roller chain', 'htd', 'gt2', 'sprocket']) {
      expect(searchBench(query).some((hit) => hit.id === 'beltdrive'), query).toBe(true)
    }
  })
})
