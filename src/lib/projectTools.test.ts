import { describe, expect, it } from 'vitest'
import { bomTotals, lineExtended } from '@/lib/bom'
import { parseCsv, toCsv } from '@/lib/csv'
import { actionPriority, rpn } from '@/lib/fmea'
import { taktAndOee } from '@/lib/oee'
import { adviseProcess } from '@/lib/processAdvisor'
import { projectProgress } from '@/lib/progress'
import { reportMarkdown } from '@/lib/report'
import { toleranceStack } from '@/lib/stack'
import { requireFinite } from '@/lib/validate'

describe('tolerance stack', () => {
  it('adds worst case and combines RSS', () => {
    const result = toleranceStack([
      { name: 'plate', nominal: 12, tolerance: 0.1, direction: 1 },
      { name: 'shim', nominal: 0.5, tolerance: 0.05, direction: 1 },
      { name: 'seat', nominal: 8, tolerance: 0.02, direction: -1 },
    ])
    expect(result.nominal).toBeCloseTo(4.5, 8)
    expect(result.worst).toBeCloseTo(0.17, 8)
    expect(result.rss).toBeCloseTo(Math.sqrt(0.1 ** 2 + 0.05 ** 2 + 0.02 ** 2), 8)
    expect(result.dominant).toBe('plate')
    expect(result.worstMin).toBeCloseTo(4.5 - 0.17, 8)
  })

  it('rejects a negative tolerance and a non-number', () => {
    expect(() => toleranceStack([{ name: 'a', nominal: 1, tolerance: -0.1, direction: 1 }])).toThrow(/at least 0/)
    expect(() => toleranceStack([{ name: 'a', nominal: Number.NaN, tolerance: 0.1, direction: 1 }])).toThrow(/real number/)
  })
})

describe('takt and OEE', () => {
  it('computes takt, the three factors, and a pass against takt', () => {
    const result = taktAndOee({
      availableMinutes: 480,
      demand: 240,
      plannedMinutes: 480,
      runMinutes: 432,
      idealSeconds: 60,
      measuredSeconds: 90,
      totalCount: 400,
      goodCount: 380,
    })
    expect(result.taktMinutes).toBeCloseTo(2, 8)
    expect(result.availability).toBeCloseTo(0.9, 8)
    expect(result.performance).toBeCloseTo((60 * 400) / (432 * 60), 8)
    expect(result.quality).toBeCloseTo(0.95, 8)
    expect(result.oee).toBeCloseTo(0.9 * result.performance * 0.95, 8)
    expect(result.fitsTakt).toBe(true)
  })

  it('rejects impossible counts and a zero demand', () => {
    const base = {
      availableMinutes: 60,
      demand: 10,
      plannedMinutes: 60,
      runMinutes: 60,
      idealSeconds: 10,
      measuredSeconds: null,
      totalCount: 10,
      goodCount: 10,
    }
    expect(() => taktAndOee({ ...base, goodCount: 11 })).toThrow(/cannot exceed/)
    expect(() => taktAndOee({ ...base, demand: 0 })).toThrow(/at least 1/)
    expect(() => taktAndOee({ ...base, runMinutes: 90 })).toThrow(/planned time/)
    expect(() => taktAndOee({ ...base, idealSeconds: Number.NaN })).toThrow(/real number/)
  })
})

describe('PFMEA numbers', () => {
  it('multiplies RPN and sorts a severe undetected failure as high', () => {
    expect(rpn(9, 8, 4)).toBe(288)
    expect(actionPriority(9, 8, 4)).toBe('H')
    expect(actionPriority(9, 1, 1)).toBe('L')
    expect(actionPriority(2, 2, 2)).toBe('L')
    expect(() => actionPriority(11, 1, 1)).toThrow(/at most 10/)
    expect(() => rpn(8.5, 1, 1)).toThrow(/whole number/)
  })
})

describe('BOM and CSV', () => {
  it('extends a line and refuses a negative cost', () => {
    expect(lineExtended({ qty: 4, unitCost: 2.5, massEachKg: 0.3 })).toEqual({ cost: 10, mass: 1.2 })
    expect(bomTotals([{ qty: 2, unitCost: 5, massEachKg: 1 }, { qty: 0, unitCost: 9, massEachKg: 1 }])).toEqual({
      cost: 10,
      mass: 2,
      count: 2,
    })
    expect(() => lineExtended({ qty: -1, unitCost: 1, massEachKg: 0 })).toThrow(/at least 0/)
  })

  it('round-trips quotes and commas', () => {
    const csv = toCsv(['description', 'vendor'], [{ description: 'Plate, 12 mm', vendor: 'shop' }])
    expect(parseCsv(csv)).toEqual([{ description: 'Plate, 12 mm', vendor: 'shop' }])
    expect(() => parseCsv('a,b\n1')).toThrow(/columns/)
  })
})

describe('process advisor and completion', () => {
  it('prefers a turned part for a shaft and rejects print for a tight structural part', () => {
    const turned = adviseProcess({
      material: 'steel',
      quantity: 2,
      toleranceMm: 0.02,
      geometry: 'rotational',
      duty: 'tooling',
    })
    expect(turned[0]?.id).toBe('turn')
    const printed = adviseProcess({
      material: 'aluminum',
      quantity: 1,
      toleranceMm: 0.05,
      geometry: 'prismatic',
      duty: 'structural',
    })
    expect(printed.find((row) => row.id === 'print')?.fit).toBe('poor')
    expect(() => adviseProcess({ material: 'aluminum', quantity: 0, toleranceMm: 0.2, geometry: 'frame', duty: 'tooling' })).toThrow(
      /at least 1/,
    )
  })

  it('holds completion under 100 while a high finding is open', () => {
    const open = projectProgress({
      todos: [{ done: true }, { done: true }],
      openHighFindings: 1,
      openHighRisks: 0,
    })
    expect(open.percent).toBe(100)
    expect(open.shown).toBe(99)
    expect(open.held).toBe(true)
    const clear = projectProgress({ todos: [{ done: true }, { done: false }], openHighFindings: 0, openHighRisks: 0 })
    expect(clear.shown).toBe(50)
    expect(clear.held).toBe(false)
  })
})

describe('report and validation', () => {
  it('puts the title block in the markdown', () => {
    const markdown = reportMarkdown({
      meta: { project: 'Nest station', author: 'Finn', revision: 'A', date: '2026-11-24', notes: 'First pass.' },
      sections: [{ id: 'bom', title: 'BOM', body: ['2 lines, $10.'] }],
    })
    expect(markdown).toContain('# Nest station')
    expect(markdown).toContain('| Author | Finn |')
    expect(markdown).toContain('## BOM')
    expect(markdown).toContain('Not a released-design allowable')
  })

  it('rejects a blank number', () => {
    expect(() => requireFinite('Span', Number.NaN)).toThrow(/real number/)
  })
})
