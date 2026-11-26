import { describe, expect, it } from 'vitest'
import { CALCULATORS } from '@/data/catalog'
import { EQUATIONS } from '@/data/equations'
import { searchBench, searchIndex } from '@/lib/search'

function ids(query: string, group?: string): string[] {
  return searchBench(query).filter((hit) => !group || hit.group === group).map((hit) => hit.id)
}

describe('bench search', () => {
  it('indexes every calculator and every equation', () => {
    const index = searchIndex()
    for (const calculator of CALCULATORS) {
      expect(index.some((hit) => hit.group === 'Calculators' && hit.id === calculator.id), calculator.id).toBe(true)
    }
    for (const equation of EQUATIONS) {
      expect(index.some((hit) => hit.group === 'Equations' && hit.id === equation.id), equation.id).toBe(true)
    }
    expect(index.some((hit) => hit.group === 'Materials')).toBe(true)
    expect(index.some((hit) => hit.group === 'Project pages' && hit.id === 'page-bom')).toBe(true)
  })

  it('resolves synonyms to the calculator they belong with', () => {
    expect(ids('torque', 'Calculators')).toContain('bolts')
    expect(ids('buckling', 'Calculators')).toContain('buckling')
    expect(ids('interference', 'Calculators')).toContain('press')
    expect(ids('life', 'Calculators')).toContain('bearing')
    expect(ids('preload', 'Equations')).toContain('bolt-torque')
    expect(ids('sigma', 'Equations')).toContain('axial-stress')
    expect(ids('K', 'Equations')).toContain('bolt-torque')
    expect(ids('deflection', 'Calculators')).toContain('beam')
    expect(ids('gantt', 'Project pages')).toContain('page-tracker')
  })

  it('still finds the record when the query has a typo', () => {
    expect(ids('prelod')).toContain('bolt-torque')
    expect(ids('torqe', 'Calculators')).toContain('bolts')
    expect(ids('bucklng', 'Calculators')).toContain('buckling')
    expect(ids('deflecion', 'Calculators')).toContain('beam')
    expect(ids('interfernce', 'Calculators')).toContain('press')
  })
})
