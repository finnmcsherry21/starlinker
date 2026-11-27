import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { FieldGate } from '@/components/FieldGate'
import { Formula } from '@/components/Formula'
import { WorkedReportView } from '@/components/WorkedReportView'
import { Button, FieldLabel, Input, Modal } from '@/components/ui'
import { CALC_BRIEFS } from '@/data/calcBriefs'
import { buildWorkedReport } from '@/lib/worked/builders'
import { useApp } from '@/state/useApp'

export function CalculatorShell({
  calculatorId,
  kicker,
  title,
  latex,
  assumptions,
  summary,
  inputs,
  children,
  results,
  footer,
}: {
  calculatorId: string
  kicker: string
  title: string
  latex: string
  assumptions: string[]
  summary: string
  inputs: Record<string, string>
  children: ReactNode
  results: ReactNode
  footer?: ReactNode
}) {
  const { saveCalc, activeProject } = useApp()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(title)
  const [saved, setSaved] = useState(false)
  const [revision, setRevision] = useState(inputs.reportRev ?? '')
  const [initials, setInitials] = useState(inputs.reportInitials ?? '')
  const [notes, setNotes] = useState(inputs.reportNotes ?? '')
  const brief = CALC_BRIEFS[calculatorId]
  useEffect(() => {
    setRevision(inputs.reportRev ?? '')
    setInitials(inputs.reportInitials ?? '')
    setNotes(inputs.reportNotes ?? '')
  }, [calculatorId, inputs.reportRev, inputs.reportInitials, inputs.reportNotes])
  const worked = useMemo(() => {
    try {
      return { report: buildWorkedReport(calculatorId, inputs, { project: activeProject?.name, revision, initials, notes }), error: null as string | null }
    } catch (error) {
      return { report: null, error: error instanceof Error ? error.message : 'The report could not be built from these inputs.' }
    }
  }, [activeProject?.name, calculatorId, initials, inputs, notes, revision])

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">{kicker}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button variant="secondary" onClick={() => window.print()}>
            Print
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setName(title)
              setSaved(false)
              setOpen(true)
            }}
          >
            Save to project
          </Button>
        </div>
      </div>
      <div className="mt-4 overflow-hidden rounded-lg border border-line bg-panel px-4 py-2 print:break-inside-avoid print:bg-white">
        <Formula tex={latex} />
      </div>
      {brief ? (
        <div className="mt-3 space-y-2">
          <DocList title="Instructions" items={brief.instructions} open />
          <DocLinks title="Reference" items={brief.reference} />
          <DocList title="Validation" items={[brief.validation]} />
        </div>
      ) : null}
      <details open className="mt-3 rounded-lg border border-line bg-panel-2/60 px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium">Assumptions</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          {assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
      <FieldGate>
        {(invalid) => (
          <>
            <div className="mt-5 grid items-start gap-6 print:block lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0 space-y-4">{children}</div>
              <aside className="rounded-lg border border-line bg-panel p-4 print:static print:mt-6 print:w-full print:border-0 print:bg-white print:p-0 lg:sticky lg:top-4" aria-live="polite">
                <h2 className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">Results</h2>
                <div className="mt-2 space-y-3">
                  {invalid.length > 0 ? (
                    <p className="text-sm text-fail">Results stay hidden until every field is valid. {invalid[0]}</p>
                  ) : (
                    results
                  )}
                </div>
              </aside>
            </div>
            {invalid.length === 0 && footer ? <div className="mt-6">{footer}</div> : null}
          </>
        )}
      </FieldGate>
      <WorkedReportView
        report={worked.report}
        error={worked.error}
        revision={revision}
        initials={initials}
        notes={notes}
        onRevision={setRevision}
        onInitials={setInitials}
        onNotes={setNotes}
      />
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Save this calculation"
        description={activeProject ? `It goes in ${activeProject.name}.` : 'Create a project first.'}
      >
        <FieldLabel htmlFor="calc-title">Title</FieldLabel>
        <Input id="calc-title" value={name} onChange={(event) => setName(event.target.value)} />
        <p className="mt-2 text-sm text-muted">{summary || 'Inputs only. Results will fill in once the fields parse.'}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (saved) {
                setOpen(false)
                return
              }
              saveCalc({
                calculatorId,
                title: name.trim() || title,
                inputs: { ...inputs, reportRev: revision, reportInitials: initials, reportNotes: notes },
                summary,
              })
              setSaved(true)
            }}
            disabled={!activeProject}
          >
            {saved ? 'Done' : 'Save'}
          </Button>
        </div>
        {saved ? <p className="mt-3 text-sm text-pass">Saved to {activeProject?.name}.</p> : null}
      </Modal>
    </section>
  )
}

function DocList({ title, items, open = false }: { title: string; items: string[]; open?: boolean }) {
  return (
    <details open={open} className="rounded-lg border border-line bg-panel-2/60 px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">{title}</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  )
}

function DocLinks({ title, items }: { title: string; items: { source: string; href?: string }[] }) {
  return (
    <details className="rounded-lg border border-line bg-panel-2/60 px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">{title}</summary>
      <ul className="mt-2 space-y-1 text-sm text-muted">
        {items.map((item) => (
          <li key={item.source}>
            {item.href ? (
              <a className="text-accent-2 underline-offset-2 hover:underline" href={item.href} target="_blank" rel="noreferrer">
                {item.source}
              </a>
            ) : (
              item.source
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}
