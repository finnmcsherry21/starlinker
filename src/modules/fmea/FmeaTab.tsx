import { useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Button, Input, Segmented, SelectBox } from '@/components/ui'
import { actionPriority, compareFindings, rpn } from '@/lib/fmea'
import { measuredCpk } from '@/lib/machine/studyLink'
import { traceStack } from '@/lib/machine/trace'
import type { CpkStudy, FmeaRow, RiskItem, StackStudy } from '@/lib/storage'
import { useApp } from '@/state/useApp'

export function FmeaTab() {
  const { activeProjectId, fmea, risks, stacks, cpk, mutate } = useApp()
  const [view, setView] = useState('pfmea')
  if (!activeProjectId) return <Empty>Create a project before a PFMEA.</Empty>
  const rows = fmea.filter((row) => row.projectId === activeProjectId)
  const projectStacks = stacks.filter((entry) => entry.projectId === activeProjectId)
  const projectCpk = cpk.filter((entry) => entry.projectId === activeProjectId)
  const riskRows = risks.filter((row) => row.projectId === activeProjectId)
  const saveRows = (next: FmeaRow[]) => mutate((state) => ({ ...state, fmea: [...state.fmea.filter((row) => row.projectId !== activeProjectId), ...next] }))
  const saveRisks = (next: RiskItem[]) => mutate((state) => ({ ...state, risks: [...state.risks.filter((row) => row.projectId !== activeProjectId), ...next] }))

  return (
    <Page
      kicker="Project"
      title="PFMEA and risks"
      lede="RPN = severity × occurrence × detection, each an integer from 1 to 10. Action priority is the AIAG & VDA FMEA Handbook (1st Edition, 2019) table for DFMEA and PFMEA: severity first, then occurrence, then detection. FMEA-MSR is a different table. Risks that are not failure modes stay in the register."
      actions={
        view === 'pfmea' ? (
          <Button variant="secondary" onClick={() => saveRows([...rows, blankFmea(activeProjectId)])}>Add failure mode</Button>
        ) : (
          <Button variant="secondary" onClick={() => saveRisks([...riskRows, blankRisk(activeProjectId)])}>Add risk</Button>
        )
      }
    >
      <Segmented
        label="Register"
        value={view}
        onChange={setView}
        options={[{ value: 'pfmea', label: 'PFMEA' }, { value: 'risks', label: 'Risk register' }]}
      />
      {view === 'pfmea' ? (
        rows.length === 0 ? <Empty>No failure modes yet.</Empty> : (
          <div className="space-y-3">
            <p className="text-xs text-muted">Sorted by action priority, then RPN. Severity, occurrence, and detection are 1 to 10. A 1 is unlikely or almost sure to be caught. A 10 is almost sure to happen or almost sure to escape.</p>
            {[...rows].sort(compareFindings).map((row) => {
              const score = rpn(row.severity, row.occurrence, row.detection)
              const ap = actionPriority(row.severity, row.occurrence, row.detection)
              return (
                <article key={row.id} className="rounded-lg border border-line bg-panel p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`text-sm font-semibold ${ap === 'H' ? 'text-fail' : ap === 'M' ? 'text-warn' : 'text-pass'}`}>AP {ap} · RPN {score}</p>
                    <button type="button" className="text-xs text-fail" onClick={() => saveRows(rows.filter((entry) => entry.id !== row.id))}>Remove</button>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Input aria-label="Item" placeholder="Item" value={row.item} onChange={(event) => saveRows(patch(rows, row.id, { item: event.target.value }))} />
                    <Input aria-label="Failure mode" placeholder="Failure mode" value={row.failureMode} onChange={(event) => saveRows(patch(rows, row.id, { failureMode: event.target.value }))} />
                    <Input aria-label="Effect" placeholder="Effect on the station" value={row.effect} onChange={(event) => saveRows(patch(rows, row.id, { effect: event.target.value }))} />
                    <Input aria-label="Cause" placeholder="Cause" value={row.cause} onChange={(event) => saveRows(patch(rows, row.id, { cause: event.target.value }))} />
                    <Input aria-label="Controls" placeholder="Current controls" value={row.controls} onChange={(event) => saveRows(patch(rows, row.id, { controls: event.target.value }))} />
                    <Input aria-label="Action" placeholder="Action" value={row.action} onChange={(event) => saveRows(patch(rows, row.id, { action: event.target.value }))} />
                    <Input aria-label="Owner" placeholder="Owner" value={row.owner} onChange={(event) => saveRows(patch(rows, row.id, { owner: event.target.value }))} />
                    <Score label="Severity" value={row.severity} onChange={(severity) => saveRows(patch(rows, row.id, { severity }))} />
                    <Score label="Occurrence" value={row.occurrence} onChange={(occurrence) => saveRows(patch(rows, row.id, { occurrence }))} />
                    <Score label="Detection" value={row.detection} onChange={(detection) => saveRows(patch(rows, row.id, { detection }))} />
                    <Input aria-label="Control plan" placeholder="Control plan" value={row.controlPlan} onChange={(event) => saveRows(patch(rows, row.id, { controlPlan: event.target.value }))} />
                    <SelectBox aria-label="Linked stack" value={row.stackId} onChange={(event) => saveRows(patch(rows, row.id, { stackId: event.target.value }))}>
                      <option value="">No stack</option>
                      {projectStacks.map((stack) => <option key={stack.id} value={stack.id}>{stack.name}</option>)}
                    </SelectBox>
                    <SelectBox aria-label="Linked Cpk" value={row.cpkStudyId} onChange={(event) => saveRows(patch(rows, row.id, { cpkStudyId: event.target.value }))}>
                      <option value="">No Cpk study</option>
                      {projectCpk.map((study) => <option key={study.id} value={study.id}>{study.name}</option>)}
                    </SelectBox>
                    <SelectBox aria-label="Status" value={row.status} onChange={(event) => saveRows(patch(rows, row.id, { status: event.target.value as FmeaRow['status'] }))}>
                      <option value="open">Open</option>
                      <option value="doing">Doing</option>
                      <option value="closed">Closed</option>
                    </SelectBox>
                  </div>
                  <StackNote rowStack={row.stackId} stacks={projectStacks} studies={projectCpk} />
                </article>
              )
            })}
          </div>
        )
      ) : riskRows.length === 0 ? <Empty>No risks yet. Use this for lead time, an unknown load, or a review that has not happened.</Empty> : (
        <div className="space-y-3">
          {[...riskRows].sort((a, b) => IMPACT[b.impact] - IMPACT[a.impact]).map((risk) => (
            <article key={risk.id} className="rounded-lg border border-line bg-panel p-3">
              <div className="flex justify-between gap-2">
                <Input aria-label="Risk title" value={risk.title} onChange={(event) => saveRisks(patch(riskRows, risk.id, { title: event.target.value }))} />
                <button type="button" className="text-xs text-fail" onClick={() => saveRisks(riskRows.filter((entry) => entry.id !== risk.id))}>Remove</button>
              </div>
              <textarea aria-label="Risk detail" className="mt-2 min-h-16 w-full rounded-md border border-line bg-panel px-2 py-1 text-sm" value={risk.detail} onChange={(event) => saveRisks(patch(riskRows, risk.id, { detail: event.target.value }))} />
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <SelectBox aria-label="Impact" value={risk.impact} onChange={(event) => saveRisks(patch(riskRows, risk.id, { impact: event.target.value as RiskItem['impact'] }))}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </SelectBox>
                <SelectBox aria-label="Risk status" value={risk.status} onChange={(event) => saveRisks(patch(riskRows, risk.id, { status: event.target.value as RiskItem['status'] }))}>
                  <option value="open">Open</option>
                  <option value="watching">Watching</option>
                  <option value="closed">Closed</option>
                </SelectBox>
                <Input aria-label="Risk owner" placeholder="Owner" value={risk.owner} onChange={(event) => saveRisks(patch(riskRows, risk.id, { owner: event.target.value }))} />
              </div>
            </article>
          ))}
        </div>
      )}
    </Page>
  )
}

function Score({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="text-sm">
      {label}
      <SelectBox aria-label={label} className="mt-1" value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {Array.from({ length: 10 }, (_, index) => index + 1).map((score) => <option key={score} value={score}>{score}</option>)}
      </SelectBox>
    </label>
  )
}

function patch<T extends { id: string }>(rows: T[], id: string, next: Partial<T>): T[] {
  return rows.map((row) => (row.id === id ? { ...row, ...next } : row))
}

function StackNote({
  rowStack,
  stacks,
  studies,
}: {
  rowStack: string
  stacks: StackStudy[]
  studies: CpkStudy[]
}) {
  const stack = stacks.find((entry) => entry.id === rowStack)
  if (!stack) return null
  const trace = traceStack({
    governing: stack.governing,
    assumedCpk: stack.assumedCpk,
    measuredCpk: measuredCpk(studies.find((entry) => entry.id === stack.cpkStudyId)),
  })
  return <p className={`mt-2 text-xs ${trace.tone === 'fail' ? 'text-fail' : 'text-muted'}`}>{stack.name}: {trace.message}</p>
}

function blankFmea(projectId: string): FmeaRow {
  return { id: crypto.randomUUID(), projectId, item: '', failureMode: '', effect: '', severity: 5, cause: '', occurrence: 5, controls: '', detection: 5, action: '', owner: '', status: 'open', stackId: '', cpkStudyId: '', controlPlan: '' }
}

function blankRisk(projectId: string): RiskItem {
  return { id: crypto.randomUUID(), projectId, title: '', detail: '', impact: 'medium', status: 'open', owner: '' }
}

const IMPACT: Record<RiskItem['impact'], number> = { low: 1, medium: 2, high: 3 }
