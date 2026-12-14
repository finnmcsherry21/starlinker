import { CHECKLISTS } from '@/data/checklists'
import { bomRollup, lineExtended } from '@/lib/bom'
import { actionPriority, rpn } from '@/lib/fmea'
import { taktAndOee } from '@/lib/oee'
import { projectProgress } from '@/lib/progress'
import { compareJointResults } from '@/lib/joint/compare'
import { jointFromFields } from '@/lib/joint/fromFields'
import { pryingReportLines } from '@/lib/joint/prying'
import type { BoltFigure, ReportDocument, ReportSection } from '@/lib/report'
import { measuredCpk } from '@/lib/machine/studyLink'
import { traceStack } from '@/lib/machine/trace'
import { toleranceStack } from '@/lib/stack'
import type { Persisted } from '@/lib/storage'
import { parseLooseNumber } from '@/lib/validate'
import { buildWorkedReport } from '@/lib/worked/builders'
import { workedReportLines } from '@/lib/worked/report'

export type ReportFlags = {
  notes: boolean
  calcs: boolean
  bom: boolean
  stacks: boolean
  cpk: boolean
  fai: boolean
  fmea: boolean
  risks: boolean
  tracker: boolean
  takt: boolean
  checks: boolean
  library: boolean
  joints: boolean
}

export const REPORT_FLAGS: { id: keyof ReportFlags; label: string }[] = [
  { id: 'notes', label: 'Notes' },
  { id: 'calcs', label: 'Saved calculations' },
  { id: 'bom', label: 'BOM' },
  { id: 'stacks', label: 'Tolerance stacks' },
  { id: 'cpk', label: 'Capability' },
  { id: 'fai', label: 'Buyoff' },
  { id: 'fmea', label: 'PFMEA' },
  { id: 'risks', label: 'Risk register' },
  { id: 'tracker', label: 'To-dos and schedule' },
  { id: 'takt', label: 'Takt and OEE' },
  { id: 'checks', label: 'Design-review checklists' },
  { id: 'library', label: 'Work library titles' },
  { id: 'joints', label: 'Bolted joints' },
]

export function buildReport(state: Persisted, projectId: string, flags: ReportFlags, libraryTitles: string[], joints: string[] = []): ReportDocument {
  const project = state.projects.find((entry) => entry.id === projectId)
  const sections: ReportSection[] = []
  const of = <T extends { projectId: string }>(rows: T[]) => rows.filter((row) => row.projectId === projectId)

  if (flags.calcs) {
    sections.push({
      id: 'calcs',
      title: 'Saved calculations',
      body: of(state.calcs).flatMap((calc) => {
        const headline = `${calc.title} (${calc.calculatorId}): ${calc.summary || 'inputs saved'}`
        try {
          const worked = buildWorkedReport(calc.calculatorId, calc.inputs, {
            project: project?.name,
            notes: calc.inputs.reportNotes,
            revision: calc.inputs.reportRev || project?.revision,
            initials: calc.inputs.reportInitials || project?.author,
            when: calc.updatedAt,
          })
          return [headline, ...workedReportLines(worked), '']
        } catch (error) {
          return [`${headline} ${error instanceof Error ? error.message : ''}`.trim()]
        }
      }),
    })
  }
  if (flags.bom) {
    const lines = of(state.bom)
    const totals = bomRollup(lines)
    sections.push({
      id: 'bom',
      title: 'BOM',
      body: [
        ...lines.map((line) => {
          const extended = lineExtended(line)
          return `${line.qty} × ${line.description || 'Untitled'} [${line.source}] ${line.partNumber} ${line.vendor} — $${extended.cost.toFixed(2)}, ${extended.mass.toFixed(3)} kg. ${line.material} / ${line.process}`
        }),
        lines.length ? `Total ${lines.length} lines, $${totals.cost.toFixed(2)}, ${totals.mass.toFixed(3)} kg.` : 'No lines.',
      ],
    })
  }
  if (flags.stacks) {
    sections.push({
      id: 'stacks',
      title: 'Tolerance stacks',
      body: of(state.stacks).map((study) => {
        try {
          const result = toleranceStack(study.rows.map((row) => ({
            name: row.name,
            nominal: parseLooseNumber(row.nominal || '0', row.name || 'Nominal'),
            tolerance: parseLooseNumber(row.tolerance || '0', 'Tolerance'),
            direction: row.direction === '-1' ? -1 : 1,
          })))
          const linked = state.cpk.find((entry) => entry.id === study.cpkStudyId)
          const trace = traceStack({ governing: study.governing, assumedCpk: study.assumedCpk, measuredCpk: measuredCpk(linked) })
          return `${study.name} (${study.governing}): nominal ${result.nominal} ${study.unit}, worst case ±${result.worst}, RSS ±${result.rss.toFixed(4)}. Dominant: ${result.dominant ?? '—'}. ${trace.message}`
        } catch (error) {
          return `${study.name}: ${error instanceof Error ? error.message : 'incomplete'}`
        }
      }),
    })
  }
  if (flags.cpk) {
    sections.push({
      id: 'cpk',
      title: 'Capability',
      body: of(state.cpk).map((study) => {
        const value = measuredCpk(study)
        return `${study.name}: LSL ${study.lsl}, USL ${study.usl}, Cpk ${value == null ? 'incomplete' : value.toFixed(3)} against ${study.minimumCpk}.`
      }),
    })
  }
  if (flags.fai) {
    sections.push({
      id: 'fai',
      title: 'Buyoff',
      body: of(state.fai).map((row) => `${row.characteristic || 'Characteristic'}: spec ${row.spec || '—'}, actual ${row.actual || '—'}, gauge ${row.gauge || '—'} [${row.result}]`),
    })
  }
  if (flags.fmea) {
    sections.push({
      id: 'fmea',
      title: 'PFMEA',
      body: of(state.fmea).map((row) => `${row.item || 'Untitled item'}: ${row.failureMode || 'unspecified mode'}. S${row.severity} O${row.occurrence} D${row.detection}, RPN ${rpn(row.severity, row.occurrence, row.detection)}, AP ${actionPriority(row.severity, row.occurrence, row.detection)}, ${row.status}. ${row.action}`),
    })
  }
  if (flags.risks) {
    sections.push({
      id: 'risks',
      title: 'Risk register',
      body: of(state.risks).map((risk) => `${risk.title} [${risk.impact}, ${risk.status}] ${risk.owner}: ${risk.detail}`),
    })
  }
  if (flags.tracker) {
    const todos = of(state.todos)
    const findings = of(state.fmea).filter((row) => row.status !== 'closed' && (actionPriority(row.severity, row.occurrence, row.detection) === 'H' || row.severity >= 9)).length
    const highRisks = of(state.risks).filter((risk) => risk.status !== 'closed' && risk.impact === 'high').length
    const progress = projectProgress({ todos, openHighFindings: findings, openHighRisks: highRisks })
    sections.push({
      id: 'tracker',
      title: 'Tracker',
      body: [
        `${progress.done} of ${progress.total} to-dos done. Shown completion ${progress.shown.toFixed(0)}%.${progress.reason ? ` ${progress.reason}` : ''}`,
        ...todos.map((todo) => `${todo.done ? '[x]' : '[ ]'}${todo.revisit ? ' (revisit)' : ''} ${todo.group}: ${todo.title}`),
        ...of(state.gantt).map((task) => `${task.name}: ${task.start} → ${task.end}`),
      ],
    })
  }
  if (flags.takt) {
    const record = state.takt.find((row) => row.projectId === projectId)
    sections.push({
      id: 'takt',
      title: 'Takt and OEE',
      body: record ? [describeTakt(record)] : ['No takt record yet.'],
    })
  }
  if (flags.checks) {
    const marks = of(state.checks)
    sections.push({
      id: 'checks',
      title: 'Design review',
      body: CHECKLISTS.flatMap((list) => list.items.map((item) => {
        const mark = marks.find((entry) => entry.listId === list.id && entry.itemId === item.id)
        return `${list.title} — ${item.text} [${mark?.mark ?? 'open'}]${mark?.note ? ` ${mark.note}` : ''}`
      })),
    })
  }
  if (flags.library) {
    sections.push({
      id: 'library',
      title: 'Work library',
      body: libraryTitles.length ? libraryTitles : ['No library titles included.'],
    })
  }
  if (flags.joints) {
    const saved = (state.jointPresets ?? []).flatMap((preset) => [
      `${preset.name}: ${preset.summary || 'inputs saved'}`,
      ...pryingReportLines(preset.inputs),
    ])
    const body = [...saved, ...joints]
    sections.push({
      id: 'joints',
      title: 'Bolted joints',
      body: body.length ? body : ['No bolted joint is saved in the notebook or the work library.'],
    })
    for (const preset of state.jointPresets ?? []) {
      const figure = boltFigure(preset.inputs)
      if (!figure) continue
      sections.push({ id: `plot-${preset.id}`, title: `${preset.name} pattern`, body: ['Green is a margin at least 0. Amber is within 0.1 under. Red is further under.'], figure })
    }
    const compared = (state.jointPresets ?? []).slice(0, 3)
    if (compared.length >= 2) {
      const columns = compared.map((preset) => ({ name: preset.name, inputs: preset.inputs, summary: preset.summary }))
      const metrics = compareJointResults(columns)
      sections.push({
        id: 'joint-compare',
        title: 'Joint comparison',
        body: [
          compared.map((preset) => preset.name).join(' | '),
          ...metrics.map((row) => {
            const cells = row.values.map((value, index) => {
              const unit = row.unit ? ` ${row.unit}` : ''
              const delta = row.deltas[index] ? ` (Δ ${row.deltas[index]}${unit})` : ''
              const mark = row.worst === index ? ' worst' : ''
              return `${value}${unit}${delta}${mark}`
            })
            return `${row.label}: ${cells.join(' | ')}`
          }),
        ],
      })
    }
  }

  return {
    meta: {
      project: project?.name ?? 'Untitled project',
      author: project?.author ?? '',
      revision: project?.revision ?? '',
      date: new Date().toISOString().slice(0, 10),
      notes: flags.notes ? (project?.notes ?? '') : '',
    },
    sections,
  }
}

function boltFigure(inputs: Record<string, string>): BoltFigure | undefined {
  try {
    const result = jointFromFields(inputs)
    return {
      kind: 'bolts',
      bolts: result.bolts.map((bolt) => {
        const margins = [bolt.yieldMargin, bolt.ultimateMargin, bolt.separationMargin].filter((value) => Number.isFinite(value))
        const worst = margins.length ? Math.min(...margins) : 0
        return {
          id: bolt.id,
          x: bolt.x * 1000,
          y: bolt.y * 1000,
          tone: worst >= 0 ? 'pass' as const : worst >= -0.1 ? 'warn' as const : 'fail' as const,
          label: `${bolt.id} ${(bolt.shear / 1000).toFixed(1)} kN`,
        }
      }),
    }
  } catch {
    return undefined
  }
}

function describeTakt(record: Persisted['takt'][number]): string {
  try {
    const result = taktAndOee({
      availableMinutes: parseLooseNumber(record.availableMinutes, 'Available time'),
      demand: parseLooseNumber(record.demand, 'Demand'),
      plannedMinutes: parseLooseNumber(record.plannedMinutes, 'Planned time'),
      runMinutes: parseLooseNumber(record.runMinutes, 'Run time'),
      idealSeconds: parseLooseNumber(record.idealSeconds, 'Ideal cycle'),
      measuredSeconds: record.measuredSeconds.trim() ? parseLooseNumber(record.measuredSeconds, 'Measured cycle') : null,
      totalCount: parseLooseNumber(record.totalCount, 'Total count'),
      goodCount: parseLooseNumber(record.goodCount, 'Good count'),
    })
    return `Takt ${result.taktSeconds.toFixed(1)} s. OEE ${(result.oee * 100).toFixed(1)}% (A ${(result.availability * 100).toFixed(0)}%, P ${(result.performance * 100).toFixed(0)}%, Q ${(result.quality * 100).toFixed(0)}%). Cycle ${result.compareSeconds} s ${result.fitsTakt ? 'fits' : 'misses'} takt.`
  } catch (error) {
    return error instanceof Error ? error.message : 'Takt inputs are incomplete.'
  }
}
