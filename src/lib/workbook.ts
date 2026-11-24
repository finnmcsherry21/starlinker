import type { Persisted } from '@/lib/storage'
import { measuredCpk } from '@/lib/machine/studyLink'
import { toleranceStack } from '@/lib/stack'
import { parseLooseNumber } from '@/lib/validate'

const YELLOW = { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFFFF2CC' } }

export async function buildPacket(state: Persisted, projectId: string): Promise<ArrayBuffer> {
  const ExcelJS = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Bench'
  const project = state.projects.find((entry) => entry.id === projectId)
  const sign = workbook.addWorksheet('Sign-off')
  sign.getCell('A1').value = 'Prepared'
  sign.getCell('A2').value = 'Checked'
  sign.getCell('A3').value = 'Approved'
  sign.getCell('B1').value = project?.author || ''
  sign.getCell('C1').value = 'Date'
  sign.getCell('C2').value = 'Date'
  sign.getCell('C3').value = 'Date'
  sign.getCell('A5').value = 'Names and dates are filled by people. The sheet does not sign itself.'
  sign.getCell('A6').value = project ? `${project.name}  rev ${project.revision || '—'}` : 'No project'
  sign.getColumn(1).width = 18
  sign.getColumn(2).width = 28

  const stacks = state.stacks.filter((study) => study.projectId === projectId)
  stacks.forEach((study, index) => {
    const sheet = workbook.addWorksheet(`Stack ${index + 1}`.slice(0, 31))
    sheet.getCell('A1').value = study.name
    sheet.getCell('A2').value = study.governing === 'rss' ? 'Governing: RSS' : 'Governing: worst case'
    sheet.getCell('A3').value = 'Yellow cells are inputs. Nominal, worst case, and RSS are formulas.'
    sheet.getRow(4).values = ['Name', 'Nominal', 'Tolerance', 'Direction', 'Signed', 'Absolute']
    const start = 5
    study.rows.forEach((row, rowIndex) => {
      const line = start + rowIndex
      sheet.getCell(`A${line}`).value = row.name
      const nominal = numberOrBlank(row.nominal)
      const tolerance = numberOrBlank(row.tolerance)
      sheet.getCell(`B${line}`).value = nominal
      sheet.getCell(`C${line}`).value = tolerance
      sheet.getCell(`D${line}`).value = row.direction === '-1' ? -1 : 1
      sheet.getCell(`B${line}`).fill = YELLOW
      sheet.getCell(`C${line}`).fill = YELLOW
      sheet.getCell(`D${line}`).fill = YELLOW
      sheet.getCell(`E${line}`).value = { formula: `B${line}*D${line}` }
      sheet.getCell(`F${line}`).value = { formula: `ABS(C${line})` }
    })
    const end = Math.max(start, start + study.rows.length - 1)
    sheet.getCell('H4').value = 'Nominal'
    sheet.getCell('H5').value = 'Worst case'
    sheet.getCell('H6').value = 'RSS'
    sheet.getCell('I4').value = { formula: `SUM(E${start}:E${end})` }
    sheet.getCell('I5').value = { formula: `SUM(F${start}:F${end})` }
    sheet.getCell('I6').value = { formula: `SQRT(SUMSQ(F${start}:F${end}))` }
    try {
      const check = toleranceStack(study.rows.map((row) => ({
        name: row.name,
        nominal: parseLooseNumber(row.nominal || '0', 'Nominal'),
        tolerance: parseLooseNumber(row.tolerance || '0', 'Tolerance'),
        direction: row.direction === '-1' ? -1 as const : 1 as const,
      })))
      sheet.getCell('H8').value = 'Checked nominal'
      sheet.getCell('I8').value = check.nominal
    } catch {
      sheet.getCell('H8').value = 'Stack has a non-number'
    }
  })
  if (stacks.length === 0) {
    const sheet = workbook.addWorksheet('Stack')
    sheet.getCell('A1').value = 'No stacks in this project.'
  }

  const capability = workbook.addWorksheet('Capability')
  capability.getRow(1).values = ['Study', 'LSL', 'USL', 'Cpk', 'Minimum', 'Linked stack']
  state.cpk.filter((study) => study.projectId === projectId).forEach((study, index) => {
    const line = index + 2
    capability.getCell(`A${line}`).value = study.name
    capability.getCell(`B${line}`).value = numberOrBlank(study.lsl)
    capability.getCell(`C${line}`).value = numberOrBlank(study.usl)
    capability.getCell(`B${line}`).fill = YELLOW
    capability.getCell(`C${line}`).fill = YELLOW
    const cpk = measuredCpk(study)
    capability.getCell(`D${line}`).value = cpk ?? 'incomplete'
    capability.getCell(`E${line}`).value = study.minimumCpk
    capability.getCell(`F${line}`).value = stacks.find((stack) => stack.id === study.stackId)?.name || ''
  })

  const fmea = workbook.addWorksheet('PFMEA')
  fmea.getRow(1).values = ['Item', 'Mode', 'S', 'O', 'D', 'Action', 'Control plan', 'Stack']
  state.fmea.filter((row) => row.projectId === projectId).forEach((row, index) => {
    const line = index + 2
    fmea.getCell(`A${line}`).value = row.item
    fmea.getCell(`B${line}`).value = row.failureMode
    fmea.getCell(`C${line}`).value = row.severity
    fmea.getCell(`D${line}`).value = row.occurrence
    fmea.getCell(`E${line}`).value = row.detection
    fmea.getCell(`F${line}`).value = row.action
    fmea.getCell(`G${line}`).value = row.controlPlan
    fmea.getCell(`H${line}`).value = stacks.find((stack) => stack.id === row.stackId)?.name || ''
    fmea.getCell(`I${line}`).value = { formula: `C${line}*D${line}*E${line}` }
  })
  fmea.getCell('I1').value = 'RPN'

  const buyoff = workbook.addWorksheet('Buyoff')
  buyoff.getRow(1).values = ['Characteristic', 'Spec', 'Actual', 'Gauge', 'Result']
  state.fai.filter((row) => row.projectId === projectId).forEach((row, index) => {
    const line = index + 2
    buyoff.getCell(`A${line}`).value = row.characteristic
    buyoff.getCell(`B${line}`).value = row.spec
    buyoff.getCell(`C${line}`).value = row.actual
    buyoff.getCell(`C${line}`).fill = YELLOW
    buyoff.getCell(`D${line}`).value = row.gauge
    buyoff.getCell(`E${line}`).value = row.result
  })

  const buffer = await workbook.xlsx.writeBuffer()
  return buffer as ArrayBuffer
}

function numberOrBlank(raw: string): number | string {
  try {
    return parseLooseNumber(raw, 'value')
  } catch {
    return raw
  }
}
