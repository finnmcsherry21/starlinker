import { Formula } from '@/components/Formula'
import { TextField } from '@/components/UnitField'
import { fieldNote } from '@/data/fieldNotes'
import { sig } from '@/lib/format'
import type { WorkedReport } from '@/lib/worked/report'

const SOURCE: Record<string, string> = {
  'user-entered': 'User-entered',
  default: 'Default / typical',
  preset: 'Preset',
  catalog: 'Catalog',
  solved: 'Solved for',
  excluded: 'Excluded, switch off',
}

export function WorkedReportView({
  report,
  error,
  revision,
  initials,
  notes,
  onRevision,
  onInitials,
  onNotes,
}: {
  report: WorkedReport | null
  error: string | null
  revision: string
  initials: string
  notes: string
  onRevision: (value: string) => void
  onInitials: (value: string) => void
  onNotes: (value: string) => void
}) {
  return (
    <section className="mt-8 rounded-lg border border-line bg-panel p-4 print:break-before-page print:border-0 print:bg-white print:p-0" aria-label="Calculation report">
      <h2 className="text-lg font-semibold">Calculation report</h2>
      <p className="mt-1 text-sm text-muted">The equation, the same equation with these inputs plugged in, and the answer you would defend in a design review.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3 print:hidden">
        <TextField label="Revision" info={fieldNote('report.revision')} value={revision} onChange={onRevision} />
        <TextField label="Initials" info={fieldNote('report.initials')} value={initials} onChange={onInitials} />
        <TextField label="Design notes" info={fieldNote('report.notes')} value={notes} onChange={onNotes} multiline />
      </div>
      {error ? <p className="mt-3 text-sm text-fail">{error}</p> : null}
      {report ? <ReportBody report={report} /> : null}
    </section>
  )
}

function ReportBody({ report }: { report: WorkedReport }) {
  return (
    <div className="mt-4 space-y-4 text-sm">
      <header className="grid gap-1 border-b border-line pb-3 sm:grid-cols-2">
        <p><span className="text-muted">Project. </span>{report.project}</p>
        <p><span className="text-muted">Calculator. </span>{report.title}</p>
        <p><span className="text-muted">When. </span>{report.when.replace('T', ' ').slice(0, 19)} UTC</p>
        <p><span className="text-muted">Toolkit. </span>{report.version}</p>
        <p><span className="text-muted">Revision. </span>{report.revision || '—'}</p>
        <p><span className="text-muted">Initials. </span>{report.initials || '—'}</p>
      </header>
      {report.inputs.length ? (
        <table className="w-full text-left">
          <caption className="mb-1 text-left font-medium">Inputs</caption>
          <thead>
            <tr className="text-[11px] tracking-wide text-muted uppercase">
              <th className="py-1 pr-2 font-medium">Name</th>
              <th className="py-1 pr-2 font-medium">Value</th>
              <th className="py-1 pr-2 font-medium">Unit</th>
              <th className="py-1 font-medium">Source</th>
            </tr>
          </thead>
          <tbody>
            {report.inputs.map((row) => (
              <tr key={`${row.name}-${row.value}`} className="border-t border-line">
                <td className="py-1.5 pr-2">{row.name}</td>
                <td className="py-1.5 pr-2">{row.value}</td>
                <td className="py-1.5 pr-2 text-muted">{row.unit}</td>
                <td className="py-1.5">{SOURCE[row.source] ?? row.source}{row.known ? '' : ' · off'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <ol className="space-y-4">
        {report.steps.map((step) => (
          <li key={`${step.name}-${step.symbol}`} className={step.highlight ? 'rounded-md border border-accent/40 bg-accent/10 p-3' : ''}>
            <p className="font-medium">{step.name}</p>
            <Formula tex={step.latex} />
            <p className="num">{step.substituted}</p>
            {step.intermediates.map((line) => <p key={line} className="text-muted">{line}</p>)}
            <p className={step.highlight ? 'mt-1 text-base font-semibold' : 'mt-1'}>{step.highlight ? 'Answer. ' : ''}{step.symbol} = {step.display}</p>
          </li>
        ))}
      </ol>
      {report.rearranged ? (
        <div>
          <p className="font-medium">Rearranged for the unknown</p>
          <Formula tex={report.rearranged} />
        </div>
      ) : null}
      {report.checks.length ? (
        <ul className="space-y-1">
          {report.checks.map((check) => (
            <li key={check.name}>
              <span className={check.pass ? 'text-pass' : 'text-fail'}>{check.pass ? 'Pass' : 'Check'}</span>
              {' '}{check.name}. Margin {sig(check.margin, 3)}. {check.criterion}.
            </li>
          ))}
        </ul>
      ) : null}
      <div>
        <p className="font-medium">Assumptions</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{report.assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
      <div>
        <p className="font-medium">References</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{report.references.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
      <div>
        <p className="font-medium">Design rationale</p>
        <p className="mt-1">{report.rationale}</p>
      </div>
      {report.comparison ? (
        <div>
          <p className="font-medium">Catalog comparison</p>
          <p className="mt-1">Chosen: {report.comparison.chosen}</p>
          <p>Runner-up: {report.comparison.runnerUp}</p>
          <p>Next smaller: {report.comparison.smaller}</p>
          <p className="mt-1 text-muted">{report.comparison.why}</p>
        </div>
      ) : null}
      {report.notes ? (
        <div>
          <p className="font-medium">Notes</p>
          <p className="mt-1 whitespace-pre-wrap">{report.notes}</p>
        </div>
      ) : null}
    </div>
  )
}
