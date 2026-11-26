import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { reportMarkdown } from '@/lib/report'
import { createProject, defaultPersisted, sanitizePersisted } from '@/lib/storage'
import { buildPacket } from '@/lib/workbook'

describe('older notebooks and the design packet', () => {
  it('fills Cpk links when an older stack is opened', () => {
    const parsed = sanitizePersisted({
      projects: [{ id: 'p', name: 'Nest' }],
      stacks: [{ id: 's', projectId: 'p', name: 'Height', unit: 'mm', rows: [] }],
      fmea: [{ id: 'f', projectId: 'p', severity: 9, occurrence: 8, detection: 4 }],
    })
    expect(parsed?.stacks[0]?.governing).toBe('worst')
    expect(parsed?.stacks[0]?.assumedCpk).toBe(1.33)
    expect(parsed?.stacks[0]?.cpkStudyId).toBe('')
    expect(parsed?.fmea[0]?.stackId).toBe('')
    expect(parsed?.cpk).toEqual([])
  })

  it('writes a sign-off sheet and live stack formulas', async () => {
    const state = defaultPersisted()
    const project = createProject('Packet')
    state.projects = [project]
    state.activeProjectId = project.id
    const projectId = project.id
    state.stacks = [{
      id: 's',
      projectId,
      name: 'Nest',
      unit: 'mm',
      governing: 'worst',
      assumedCpk: 1.33,
      cpkStudyId: '',
      fmeaId: '',
      rows: [
        { id: 'a', name: 'plate', nominal: '12', tolerance: '0.1', direction: '1' },
        { id: 'b', name: 'shim', nominal: '0.5', tolerance: '0.05', direction: '1' },
      ],
    }]
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(await buildPacket(state, projectId))
    const sign = workbook.getWorksheet('Sign-off')
    expect(sign?.getCell('A1').value).toBe('Prepared')
    expect(sign?.getCell('A2').value).toBe('Checked')
    expect(sign?.getCell('A3').value).toBe('Approved')
    const stack = workbook.getWorksheet('Stack 1')
    expect(stack?.getCell('I6').value).toMatchObject({ formula: 'SQRT(SUMSQ(F5:F6))' })
    expect(stack?.getCell('I5').value).toMatchObject({ formula: 'SUM(F5:F6)' })
  })

  it('puts the sign-off block in the markdown packet', () => {
    const markdown = reportMarkdown({
      meta: { project: 'Nest', author: 'Finn', revision: 'A', date: '2026-11-24', notes: '' },
      sections: [],
    })
    expect(markdown).toContain('Prepared:')
    expect(markdown).toContain('Approved:')
  })
})
