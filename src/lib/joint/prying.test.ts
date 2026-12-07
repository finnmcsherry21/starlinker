import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { FIELD_DEFS } from '@/data/registeredFields'
import { registeredInputs } from '@/data/fieldNotes'
import { searchBench } from '@/lib/search'
import { teePrying } from '@/lib/joint/prying'
import { buildWorkedReport } from '@/lib/worked/builders'

const IN = 0.0254
const KIP = 4448.2216152605
const KSI = 6.894757293168361e6

/**
 * AISC Design Examples v15.1, Example II.A-1, prying on the outstanding angle legs.
 * Manual Part 9, LRFD: a = 1.43 in, b = 3.26 in, 7/8 in bolt, p = 2.90 in,
 * δ = 0.677, Bc = 40.2 kip, Fu = 58 ksi, φ = 0.90, t = 5/8 in.
 * Published: tc = 1.73 in, α′ = 3.92, Q = 0.219, available tension = 8.80 kip per bolt.
 */
describe('flange prying', () => {
  it('reproduces the AISC double-angle prying example', () => {
    const result = teePrying({
      edge: 1.43 * IN,
      stem: 3.26 * IN,
      boltDiameter: 0.875 * IN,
      holeDiameter: (1 - 0.677) * 2.9 * IN,
      pitch: 2.9 * IN,
      thickness: 0.625 * IN,
      ultimate: 58 * KSI,
      boltTension: 40.2 * KIP,
      phi: 0.9,
    })
    expect(result.criticalThickness / IN).toBeCloseTo(1.73, 2)
    expect(result.alpha).toBeCloseTo(3.92, 1)
    expect(result.q).toBeCloseTo(0.219, 2)
    expect(result.available / KIP).toBeCloseTo(8.8, 1)
    expect(result.prying / KIP).toBeCloseTo(40.2 - 8.8, 1)
  })

  it('drops prying when the flange is thicker than tc', () => {
    const thick = teePrying({
      edge: 1.43 * IN,
      stem: 3.26 * IN,
      boltDiameter: 0.875 * IN,
      holeDiameter: (1 - 0.677) * 2.9 * IN,
      pitch: 2.9 * IN,
      thickness: 2 * IN,
      ultimate: 58 * KSI,
      boltTension: 40.2 * KIP,
      phi: 0.9,
    })
    expect(thick.alpha).toBeLessThan(0)
    expect(thick.q).toBe(1)
    expect(thick.prying).toBe(0)
    expect(thick.available).toBeCloseTo(40.2 * KIP, 6)
  })

  it('shows the AISC numbers in the calculation report and is searchable', () => {
    const report = buildWorkedReport('joint', {
      'use:tee': 'yes',
      teeEdge: '1.43 in',
      teeStem: '3.26 in',
      teeBolt: '0.875 in',
      teeHole: `${(1 - 0.677) * 2.9} in`,
      teePitch: '2.90 in',
      teeThick: '0.625 in',
      teeFu: '58 ksi',
      teeBoltTension: '40.2 kip',
      teePhi: '0.90',
    })
    const available = report.steps.find((step) => step.name === 'Available tension with prying')
    expect((available?.value ?? 0) / KIP).toBeCloseTo(8.8, 1)
    expect(available?.unit).toBe('N')
    expect(available?.substituted).toContain('N')
    for (const query of ['prying', 'tee', 'flange']) {
      expect(searchBench(query).some((hit) => hit.id === 'joint'), query).toBe(true)
    }
    const source = readFileSync('src/modules/calculators/JointCalc.tsx', 'utf8')
    const ids = new Set(FIELD_DEFS.map((field) => field.id))
    const notes = new Map(registeredInputs().map((row) => [row.id, row]))
    const found = [...source.matchAll(/fieldNote\((['"])(jointpry\.[^'"]+)\1\)/g)].map((match) => match[2] ?? '')
    expect(found.length).toBeGreaterThan(5)
    for (const id of new Set(found)) {
      expect(ids.has(id), id).toBe(true)
      expect(notes.get(id)?.body.trim().length, id).toBeGreaterThan(24)
    }
  })
})
