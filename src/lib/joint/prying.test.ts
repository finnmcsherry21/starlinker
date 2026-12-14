import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { FIELD_DEFS } from '@/data/registeredFields'
import { registeredInputs } from '@/data/fieldNotes'
import { searchBench } from '@/lib/search'
import { teePrying, pryingReportLines } from '@/lib/joint/prying'
import { buildWorkedReport } from '@/lib/worked/builders'
import { ECCENTRIC_EXAMPLE } from '@/lib/joint/example'
import { jointFromFields } from '@/lib/joint/fromFields'
import { buildReport, type ReportFlags } from '@/lib/buildReport'
import type { Persisted } from '@/lib/storage'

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

  const example = {
    edge: 1.43 * IN,
    stem: 3.26 * IN,
    boltDiameter: 0.875 * IN,
    holeDiameter: (1 - 0.677) * 2.9 * IN,
    pitch: 2.9 * IN,
    ultimate: 58 * KSI,
    boltTension: 40.2 * KIP,
    phi: 0.9,
  }

  it('clamps a thin flange at α′ ≥ 1 to Q = (t/tc)²(1+δ)', () => {
    const thin = teePrying({ ...example, thickness: 0.625 * IN })
    expect(thin.alpha).toBeGreaterThan(1)
    const unclamped = (thin.criticalThickness === 0 ? 0 : (0.625 * IN / thin.criticalThickness) ** 2) * (1 + thin.delta * thin.alpha)
    const clamped = (0.625 * IN / thin.criticalThickness) ** 2 * (1 + thin.delta)
    expect(unclamped).toBeGreaterThan(clamped)
    expect(thin.q).toBeCloseTo(clamped, 8)
    expect(thin.q).toBeLessThan(1)
    expect(thin.available).toBeCloseTo(thin.q * example.boltTension, 6)
  })

  it('is exactly at the no-prying thickness when t = tc', () => {
    const probe = teePrying({ ...example, thickness: 0.625 * IN })
    const atLimit = teePrying({ ...example, thickness: probe.criticalThickness })
    expect(atLimit.alpha).toBeCloseTo(0, 8)
    expect(atLimit.q).toBeCloseTo(1, 8)
    expect(atLimit.prying).toBe(0)
    expect(atLimit.available).toBeCloseTo(example.boltTension, 6)
  })

  it('uses the interior formula when α′ is exactly 1', () => {
    const probe = teePrying({ ...example, thickness: 0.625 * IN })
    const thickness = probe.criticalThickness / Math.sqrt(1 + probe.delta * (1 + probe.rho))
    const atOne = teePrying({ ...example, thickness })
    expect(atOne.alpha).toBeCloseTo(1, 6)
    const interior = (thickness / probe.criticalThickness) ** 2 * (1 + probe.delta * 1)
    expect(atOne.q).toBeCloseTo(interior, 6)
  })

  it('clamps α′ ≤ 0 to Q = 1', () => {
    const probe = teePrying({ ...example, thickness: 0.625 * IN })
    const thick = teePrying({ ...example, thickness: probe.criticalThickness * 1.01 })
    expect(thick.alpha).toBeLessThan(0)
    const unclamped = (probe.criticalThickness * 1.01 / thick.criticalThickness) ** 2 * (1 + thick.delta * thick.alpha)
    expect(unclamped).not.toBeCloseTo(1, 4)
    expect(thick.q).toBe(1)
    expect(thick.prying).toBe(0)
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

  it('leaves shear, tension, and slip unchanged when flange prying is off', () => {
    const teeFields = {
      teeEdge: '1.43 in',
      teeStem: '3.26 in',
      teeBolt: '0.875 in',
      teeHole: '0.937 in',
      teePitch: '2.90 in',
      teeThick: '0.25 in',
      teeFu: '58 ksi',
      teeBoltTension: '40.2 kip',
      teePhi: '0.90',
    }
    const baseline = jointFromFields(ECCENTRIC_EXAMPLE)
    const off = jointFromFields({ ...ECCENTRIC_EXAMPLE, ...teeFields, 'use:tee': 'no' })
    expect(off.interaction).toBe(baseline.interaction)
    expect(off.bolts.map((bolt) => bolt.yieldFactor)).toEqual(baseline.bolts.map((bolt) => bolt.yieldFactor))
    expect(off.bolts.map((bolt) => bolt.ultimateFactor)).toEqual(baseline.bolts.map((bolt) => bolt.ultimateFactor))
    expect(off.bolts.map((bolt) => bolt.slipFactor)).toEqual(baseline.bolts.map((bolt) => bolt.slipFactor))
    expect(pryingReportLines({ ...ECCENTRIC_EXAMPLE, ...teeFields, 'use:tee': 'no' })).toEqual([])
  })

  it('prints the prying results in the project report', () => {
    const inputs = {
      ...ECCENTRIC_EXAMPLE,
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
    }
    const lines = pryingReportLines(inputs)
    expect(lines.join(' ')).toMatch(/No-prying thickness/)
    expect(lines.join(' ')).toMatch(/mm/)
    expect(lines.join(' ')).toMatch(/Q =/)
    expect(lines.join(' ')).toMatch(/Available tension with prying/)
    expect(lines.join(' ')).toMatch(/N/)
    const flags = {
      notes: false, calcs: true, bom: false, stacks: false, cpk: false, fai: false,
      fmea: false, risks: false, tracker: false, takt: false, checks: false, library: false, joints: true,
    } satisfies ReportFlags
    const document = buildReport({
      projects: [{ id: 'p', name: 'Fixture', author: '', revision: 'A', notes: '', createdAt: '', updatedAt: '', holidays: '', scheduleStart: '' }],
      jointPresets: [{ id: 'j', name: 'Angle', inputs, summary: 'prying on' }],
      calcs: [{
        id: 'c', projectId: 'p', calculatorId: 'joint', title: 'Angle prying', inputs, summary: 'prying on',
        createdAt: '2026-12-14T00:00:00.000Z', updatedAt: '2026-12-14T00:00:00.000Z',
      }],
    } as unknown as Persisted, 'p', flags, [])
    const joints = document.sections.find((section) => section.id === 'joints')?.body.join('\n') ?? ''
    const calcs = document.sections.find((section) => section.id === 'calcs')?.body.join('\n') ?? ''
    expect(joints).toMatch(/Available tension with prying/)
    expect(joints).toMatch(/No-prying thickness/)
    expect(joints).toMatch(/Q =/)
    expect(calcs).toMatch(/Available tension with prying/)
    expect(calcs).toMatch(/T_c = .* N/)
    expect(calcs).toMatch(/t_c = .* m/)
  })
})
