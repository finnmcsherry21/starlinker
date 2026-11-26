import { describe, expect, it } from 'vitest'
import { describeVariable, EQUATIONS } from '@/data/equations'
import { ECCENTRIC_EXAMPLE } from '@/lib/joint/example'
import { jointFromFields } from '@/lib/joint/fromFields'
import { jointSummary } from '@/lib/joint/analyze'
import { gatedRoute } from '@/lib/router'
import { adoptOrphans, createProject, defaultPersisted, sanitizePersisted } from '@/lib/storage'

describe('project gate and migration', () => {
  it('keeps other routes closed until a project is selected, and lets a deep link resume', () => {
    const blocked = gatedRoute({ name: 'calculators', calc: 'joint', params: {} }, false)
    expect(blocked.blocked).toBe(true)
    expect(blocked.route.name).toBe('projects')
    const open = gatedRoute({ name: 'fmea' }, true)
    expect(open.blocked).toBe(false)
    expect(open.route.name).toBe('fmea')
    expect(gatedRoute({ name: 'projects' }, false).blocked).toBe(false)
  })

  it('moves orphan rows into My first machine without dropping them', () => {
    const parsed = sanitizePersisted({
      projects: [],
      bom: [{ id: 'b', projectId: 'gone', description: 'Plate', qty: 2, unitCost: 3, massEachKg: 1 }],
      fmea: [{ id: 'f', projectId: 'gone', severity: 9, occurrence: 8, detection: 4 }],
    })
    expect(parsed?.projects).toHaveLength(1)
    expect(parsed?.projects[0]?.name).toBe('My first machine')
    expect(parsed?.activeProjectId).toBeNull()
    expect(parsed?.bom[0]?.projectId).toBe(parsed?.projects[0]?.id)
    expect(parsed?.fmea[0]?.projectId).toBe(parsed?.projects[0]?.id)
    expect(parsed?.bom[0]?.description).toBe('Plate')
    const fresh = defaultPersisted()
    expect(fresh.projects).toEqual([])
    expect(fresh.activeProjectId).toBeNull()
    const kept = adoptOrphans({ ...fresh, projects: [createProject('Existing')], bom: [] })
    expect(kept.projects[0]?.name).toBe('Existing')
  })
})

describe('optional joint inputs', () => {
  it('temperatures off skips the thermal check and matches the no-thermal margins', () => {
    const on = jointFromFields(ECCENTRIC_EXAMPLE)
    const off = jointFromFields({ ...ECCENTRIC_EXAMPLE, 'use:thermal': 'no' })
    const cleared = jointFromFields({ ...ECCENTRIC_EXAMPLE, tCold: '', tHot: '', deltaT: '0 degC' })
    expect(on.thermal).toBeTruthy()
    expect(off.thermal).toBeUndefined()
    expect(off.skipped).toContain('thermal range')
    expect(off.preloadMin).toBeCloseTo(cleared.preloadMin, 4)
    expect(off.bolts[0]?.yieldFactor).toBeCloseTo(cleared.bolts[0]?.yieldFactor ?? 0, 4)
    expect(off.preloadMin).not.toBeCloseTo(on.preloadMin, 0)
    expect(jointSummary('Off', off)).toMatch(/Not evaluated \(input off\): thermal range/)
  })
})

describe('equation symbols', () => {
  it('gives every equation a name, a meaning, and a metric unit for every symbol', () => {
    expect(EQUATIONS.length).toBeGreaterThan(10)
    for (const equation of EQUATIONS) {
      expect(equation.variables.length, equation.id).toBeGreaterThan(0)
      for (const variable of equation.variables) {
        const described = describeVariable(variable)
        expect(described.symbol, equation.id).toBeTruthy()
        expect(described.name, equation.id).toBeTruthy()
        expect(described.meaning, equation.id).toBeTruthy()
        expect(described.unit, `${equation.id} ${described.symbol}`).toBeTruthy()
        expect(described.unit, `${equation.id} ${described.symbol}`).not.toMatch(/psi|lbf|\bin\b/)
      }
    }
  })
})
