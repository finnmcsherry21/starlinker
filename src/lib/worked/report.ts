import { sig } from '@/lib/format'
import { TOOLKIT_VERSION } from '@/lib/version'
import { evaluate, formatExpr, type Expr } from '@/lib/worked/expr'

export type InputSource = 'user-entered' | 'default' | 'preset' | 'catalog' | 'solved' | 'excluded'

export type ReportInputRow = {
  name: string
  value: string
  unit: string
  source: InputSource
  known: boolean
}

export type ReportStep = {
  symbol: string
  name: string
  latex: string
  substituted: string
  intermediates: string[]
  value: number
  unit: string
  display: string
  highlight: boolean
  expr: Expr
}

export type ReportCheck = {
  name: string
  margin: number
  criterion: string
  pass: boolean
}

export type ReportComparison = {
  chosen: string
  runnerUp: string
  smaller: string
  why: string
}

export type WorkedReport = {
  calculatorId: string
  title: string
  project: string
  when: string
  version: string
  revision: string
  initials: string
  inputs: ReportInputRow[]
  steps: ReportStep[]
  checks: ReportCheck[]
  assumptions: string[]
  references: string[]
  rationale: string
  notes: string
  rearranged: string
  comparison: ReportComparison | null
}

export type ReportContext = {
  project?: string
  revision?: string
  initials?: string
  notes?: string
  when?: string
}

export function origin(values: Record<string, string>, key: string, example: string, known: boolean): InputSource {
  if (!known) return 'excluded'
  const raw = (values[key] ?? '').trim()
  if (!raw || raw === example.trim()) return 'default'
  return 'user-entered'
}

type ReportMeta = {
  calculatorId: string
  title: string
  project: string
  revision: string
  initials: string
  notes: string
  when: string
  assumptions: string[]
  references: string[]
}

export class Draft {
  private readonly inputs: ReportInputRow[] = []
  private readonly steps: ReportStep[] = []
  private readonly checks: ReportCheck[] = []
  private comparison: ReportComparison | null = null
  private rearrangedText = ''
  private rationaleText = ''
  private readonly meta: ReportMeta

  constructor(meta: ReportMeta) {
    this.meta = meta
  }

  field(row: ReportInputRow) {
    this.inputs.push(row)
  }

  /** Add a step whose printed substitution evaluates to the same number. */
  step(spec: {
    symbol: string
    name: string
    latex: string
    expr: Expr
    unit: string
    intermediates?: string[]
    highlight?: boolean
    matches?: number
  }): number {
    const value = evaluate(spec.expr)
    if (!Number.isFinite(value)) throw new Error(`${spec.name} did not evaluate.`)
    if (spec.matches != null && !closeEnough(value, spec.matches)) {
      throw new Error(`${spec.name} substitution ${value} does not match the computed ${spec.matches}.`)
    }
    const display = `${sig(value, 4)} ${spec.unit}`.trim()
    this.steps.push({
      symbol: spec.symbol,
      name: spec.name,
      latex: spec.latex,
      substituted: `${spec.symbol} = ${formatExpr(spec.expr)}`,
      intermediates: spec.intermediates ?? [],
      value,
      unit: spec.unit,
      display,
      highlight: spec.highlight ?? false,
      expr: spec.expr,
    })
    return value
  }

  check(check: ReportCheck) {
    this.checks.push(check)
  }

  compare(comparison: ReportComparison) {
    this.comparison = comparison
  }

  rearranged(text: string) {
    this.rearrangedText = text
  }

  rationale(text: string) {
    this.rationaleText = text
  }

  finish(): WorkedReport {
    if (this.steps.length === 0) throw new Error(`${this.meta.title} produced no steps.`)
    if (!this.steps.some((step) => step.highlight)) {
      const last = this.steps[this.steps.length - 1]
      if (last) last.highlight = true
    }
    const rationale = this.rationaleText || this.autoRationale()
    return {
      calculatorId: this.meta.calculatorId,
      title: this.meta.title,
      project: this.meta.project,
      when: this.meta.when,
      version: TOOLKIT_VERSION,
      revision: this.meta.revision,
      initials: this.meta.initials,
      inputs: this.inputs,
      steps: this.steps,
      checks: this.checks,
      assumptions: this.meta.assumptions,
      references: this.meta.references,
      rationale,
      notes: this.meta.notes,
      rearranged: this.rearrangedText,
      comparison: this.comparison,
    }
  }

  private autoRationale(): string {
    const answer = [...this.steps].reverse().find((step) => step.highlight) ?? this.steps[this.steps.length - 1]
    const governing = [...this.checks].sort((a, b) => a.margin - b.margin)[0]
    const parts = [`The result used below is ${answer?.name ?? 'the last step'}: ${answer?.display ?? ''}.`]
    if (governing) {
      parts.push(
        `The governing check is ${governing.name}. The margin is ${sig(governing.margin, 3)} against ${governing.criterion}. ${governing.pass ? 'It clears that line.' : 'It does not clear that line.'}`,
      )
    }
    if (this.comparison) parts.push(this.comparison.why)
    return parts.join(' ')
  }
}

function closeEnough(left: number, right: number): boolean {
  const scale = Math.max(1, Math.abs(left), Math.abs(right))
  return Math.abs(left - right) <= 1e-6 * scale || Math.abs(left - right) <= 1e-8
}

export function openReport(
  spec: {
    calculatorId: string
    title: string
    assumptions: string[]
    references: string[]
  },
  ctx: ReportContext = {},
): Draft {
  return new Draft({
    ...spec,
    project: ctx.project?.trim() || 'No project selected',
    revision: ctx.revision?.trim() || '',
    initials: ctx.initials?.trim() || '',
    notes: ctx.notes?.trim() || '',
    when: ctx.when ?? new Date().toISOString(),
  })
}

const SOURCE_LABEL: Record<InputSource, string> = {
  'user-entered': 'User-entered',
  default: 'Default / typical',
  preset: 'Preset',
  catalog: 'Catalog',
  solved: 'Solved for',
  excluded: 'Excluded (switch off)',
}

export function workedReportLines(report: WorkedReport): string[] {
  const lines = [
    `${report.title}`,
    `Project: ${report.project}`,
    `When: ${report.when}`,
    `Toolkit ${report.version}`,
    `Revision: ${report.revision || '—'}    Initials: ${report.initials || '—'}`,
    '',
    'Inputs',
  ]
  for (const row of report.inputs) {
    lines.push(`${row.name}: ${row.value} ${row.unit} · ${SOURCE_LABEL[row.source]}${row.known ? '' : ' · switch off'}`)
  }
  lines.push('', 'Worked solution')
  for (const step of report.steps) {
    lines.push(`${step.name}`)
    lines.push(step.latex)
    lines.push(step.substituted)
    for (const note of step.intermediates) lines.push(note)
    lines.push(`${step.highlight ? 'Answer: ' : ''}${step.symbol} = ${step.display}`)
    lines.push('')
  }
  if (report.rearranged) {
    lines.push('Rearranged for the unknown', report.rearranged, '')
  }
  if (report.checks.length) {
    lines.push('Checks')
    for (const check of report.checks) {
      lines.push(`${check.pass ? 'Pass' : 'Fail'} · ${check.name} · margin ${sig(check.margin, 3)} · ${check.criterion}`)
    }
    lines.push('')
  }
  lines.push('Assumptions', ...report.assumptions, '', 'References', ...report.references, '', 'Design rationale', report.rationale)
  if (report.comparison) {
    lines.push('', 'Catalog comparison', `Chosen: ${report.comparison.chosen}`, `Runner-up: ${report.comparison.runnerUp}`, `Next smaller: ${report.comparison.smaller}`, report.comparison.why)
  }
  if (report.notes) lines.push('', 'Notes', report.notes)
  return lines
}
