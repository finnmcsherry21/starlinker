import { describe, expect, it } from 'vitest'
import { bomRollup, bomTotals, lineExtended } from '@/lib/bom'
import { parseCsv, toCsv } from '@/lib/csv'
import { actionPriority, rpn } from '@/lib/fmea'
import { taktAndOee } from '@/lib/oee'
import { adviseProcess } from '@/lib/processAdvisor'
import { projectProgress } from '@/lib/progress'
import { reportMarkdown } from '@/lib/report'
import { stackInputError, toleranceStack } from '@/lib/stack'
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
    expect(stackInputError('', 'Nominal')).toBe('Nominal is required.')
    expect(stackInputError('abc', 'Nominal')).toBe('Nominal is not a number.')
    expect(stackInputError('NaN', 'Tolerance')).toBe('Tolerance is not a number.')
    expect(stackInputError('-0.1', 'Tolerance', 0)).toBe('Tolerance must be at least 0.')
  })

  it('stacks four parts, symmetric, to 50 ± 0.25 worst case', () => {
    const result = toleranceStack([
      { name: 'a', nominal: 10, tolerance: 0.1, direction: 1 },
      { name: 'b', nominal: 20, tolerance: 0.05, direction: 1 },
      { name: 'c', nominal: 15, tolerance: 0.08, direction: 1 },
      { name: 'd', nominal: 5, tolerance: 0.02, direction: 1 },
    ])
    const rss = Math.sqrt(0.01 + 0.0025 + 0.0064 + 0.0004)
    expect(result.nominal).toBeCloseTo(50, 8)
    expect(result.worst).toBeCloseTo(0.25, 8)
    expect(result.rss).toBeCloseTo(rss, 10)
    expect(rss).toBeCloseTo(0.138924, 5)
    expect(result.worstMin).toBeCloseTo(49.75, 8)
    expect(result.worstMax).toBeCloseTo(50.25, 8)
  })

  it('subtracts the parts inside a housing, Fischer worst-case and RSS', () => {
    // Bryan R. Fischer, Mechanical Tolerance Stackup and Analysis, 2nd ed. (CRC, 2011), ch. 7–8:
    // nominal is the signed sum along the loop, worst case adds every bilateral tolerance,
    // and RSS is the root-sum-square of those tolerances. Gap = housing − parts.
    const result = toleranceStack([
      { name: 'housing', nominal: 50, tolerance: 0.1, direction: 1 },
      { name: 'part A', nominal: 20, tolerance: 0.05, direction: -1 },
      { name: 'part B', nominal: 29.5, tolerance: 0.05, direction: -1 },
    ])
    expect(result.nominal).toBeCloseTo(0.5, 8)
    expect(result.worst).toBeCloseTo(0.2, 8)
    expect(result.worstMin).toBeCloseTo(0.3, 8)
    expect(result.worstMax).toBeCloseTo(0.7, 8)
    expect(result.rss).toBeCloseTo(Math.sqrt(0.1 ** 2 + 0.05 ** 2 + 0.05 ** 2), 10)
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
    expect(() => taktAndOee({ ...base, availableMinutes: 0 })).toThrow(/greater than zero/)
  })

  it('matches the takt and OEE textbook products', () => {
    // Takt = available time / demand. 27_000 s / 450 units = 60 s.
    // Yasuhiro Monden, Toyota Production System: takt is available time divided by required quantity.
    const takt = taktAndOee({
      availableMinutes: 27000 / 60,
      demand: 450,
      plannedMinutes: 100,
      runMinutes: 90,
      idealSeconds: 51.3,
      measuredSeconds: null,
      totalCount: 100,
      goodCount: 99,
    })
    expect(takt.taktSeconds).toBeCloseTo(60, 8)
    expect(takt.availability).toBeCloseTo(0.9, 8)
    expect(takt.performance).toBeCloseTo(0.95, 8)
    expect(takt.quality).toBeCloseTo(0.99, 8)
    // Seiichi Nakajima, Introduction to TPM (1988): OEE = availability × performance × quality.
    expect(takt.oee).toBeCloseTo(0.9 * 0.95 * 0.99, 8)
    expect(takt.oee).toBeCloseTo(0.84645, 5)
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
    expect(() => lineExtended({ qty: 1, unitCost: -2, massEachKg: 0 })).toThrow(/at least 0/)
  })

  it('rolls a nested sub-assembly up by parent quantity', () => {
    const totals = bomRollup([
      { id: 'asm', parentId: '', qty: 2, unitCost: 0, massEachKg: 0 },
      { id: 'plate', parentId: 'asm', qty: 1, unitCost: 10, massEachKg: 0.5 },
      { id: 'screw', parentId: 'asm', qty: 4, unitCost: 0.25, massEachKg: 0.01 },
      { id: 'loose', parentId: '', qty: 3, unitCost: 5, massEachKg: 0.2 },
    ])
    expect(totals.cost).toBeCloseTo(2 * (10 + 4 * 0.25) + 3 * 5, 8)
    expect(totals.mass).toBeCloseTo(2 * (0.5 + 4 * 0.01) + 3 * 0.2, 8)
    expect(() => bomRollup([
      { id: 'a', parentId: 'b', qty: 1, unitCost: 1, massEachKg: 0 },
      { id: 'b', parentId: 'a', qty: 1, unitCost: 1, massEachKg: 0 },
    ])).toThrow(/contain itself/)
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
