import { useMemo, useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Callout, LimitBadge } from '@/components/Readout'
import { Button, Input } from '@/components/ui'
import { measuredCpk } from '@/lib/machine/studyLink'
import { monteCarloStack } from '@/lib/machine/montecarlo'
import { traceStack } from '@/lib/machine/trace'
import { stackInputError, stackShares, toleranceStack } from '@/lib/stack'
import type { StackStudy } from '@/lib/storage'
import { parseLooseNumber } from '@/lib/validate'
import { useApp } from '@/state/useApp'

export function StackTab() {
  const { activeProjectId, stacks, cpk, fmea, mutate, go } = useApp()
  const studies = stacks.filter((study) => study.projectId === activeProjectId)
  const [activeId, setActiveId] = useState<string | null>(studies[0]?.id ?? null)
  const study = studies.find((entry) => entry.id === activeId) ?? studies[0] ?? null
  if (!activeProjectId) return <Empty>Create a project before a stack-up.</Empty>

  const saveAll = (next: StackStudy[]) => {
    mutate((state) => ({ ...state, stacks: [...state.stacks.filter((entry) => entry.projectId !== activeProjectId), ...next] }))
  }
  const save = (next: StackStudy) => saveAll(studies.map((entry) => (entry.id === next.id ? next : entry)))
  const projectCpk = cpk.filter((entry) => entry.projectId === activeProjectId)
  const projectFmea = fmea.filter((entry) => entry.projectId === activeProjectId)

  let result: ReturnType<typeof toleranceStack> | null = null
  let error: string | null = null
  if (study && study.rows.length) {
    try {
      result = toleranceStack(study.rows.map((row) => ({
        name: row.name || 'Contributor',
        nominal: parseLooseNumber(row.nominal, `${row.name || 'Contributor'} nominal`),
        tolerance: parseLooseNumber(row.tolerance, `${row.name || 'Contributor'} tolerance`),
        plus: row.plus?.trim() ? parseLooseNumber(row.plus, `${row.name || 'Contributor'} plus`) : undefined,
        minus: row.minus?.trim() ? parseLooseNumber(row.minus, `${row.name || 'Contributor'} minus`) : undefined,
        direction: row.direction === '-1' ? -1 : 1,
      })))
    } catch (caught) {
      error = caught instanceof Error ? caught.message : 'Check the stack.'
    }
  }

  return (
    <Page
      kicker="Project"
      title="Tolerance stack"
      lede="One direction. Nominals add with the sign you set. Tolerances always open the gap. RSS is only allowed to govern when a linked Cpk study supports it."
      actions={
        <>
          <Button variant="secondary" onClick={() => {
            const created = emptyStudy(activeProjectId)
            saveAll([...studies, created])
            setActiveId(created.id)
          }}>New stack</Button>
          <Button variant="secondary" onClick={() => {
            const created = exampleStudy(activeProjectId)
            saveAll([...studies, created])
            setActiveId(created.id)
          }}>Load example</Button>
        </>
      }
    >
      {studies.length === 0 ? <Empty>No stacks yet.</Empty> : (
        <label className="block text-sm">
          Study
          <select className="mt-1 h-9 w-full max-w-sm rounded-md border border-line bg-panel px-2" value={study?.id} onChange={(event) => setActiveId(event.target.value)}>
            {studies.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>
      )}
      {study ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Name
              <Input className="mt-1" value={study.name} onChange={(event) => save({ ...study, name: event.target.value })} />
            </label>
            <label className="text-sm">Unit
              <Input className="mt-1" value={study.unit} onChange={(event) => save({ ...study, unit: event.target.value })} />
            </label>
            <label className="text-sm">Governing result
              <select className="mt-1 h-9 w-full rounded-md border border-line bg-panel px-2" value={study.governing} onChange={(event) => save({ ...study, governing: event.target.value === 'rss' ? 'rss' : 'worst' })}>
                <option value="worst">Worst case</option>
                <option value="rss">RSS</option>
              </select>
            </label>
            <label className="text-sm">Cpk this RSS assumes
              <Input className="mt-1" value={String(study.assumedCpk)} onChange={(event) => save({ ...study, assumedCpk: Number(event.target.value) || study.assumedCpk })} />
            </label>
            <label className="text-sm">Capability study
              <select className="mt-1 h-9 w-full rounded-md border border-line bg-panel px-2" value={study.cpkStudyId} onChange={(event) => save({ ...study, cpkStudyId: event.target.value })}>
                <option value="">None</option>
                {projectCpk.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </select>
            </label>
            <label className="text-sm">PFMEA row
              <select className="mt-1 h-9 w-full rounded-md border border-line bg-panel px-2" value={study.fmeaId} onChange={(event) => save({ ...study, fmeaId: event.target.value })}>
                <option value="">None</option>
                {projectFmea.map((entry) => <option key={entry.id} value={entry.id}>{entry.item || 'Untitled item'}</option>)}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <Button variant="secondary" onClick={() => go({ name: 'cpk' })}>Open Cpk</Button>
            <Button variant="secondary" onClick={() => go({ name: 'fmea' })}>Open PFMEA</Button>
          </div>
          <Trace study={study} measured={measuredCpk(projectCpk.find((entry) => entry.id === study.cpkStudyId))} />
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-panel-2 text-left text-[11px] tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-2 py-2">Contributor</th>
                  <th className="px-2 py-2">Nominal</th>
                  <th className="px-2 py-2">± tolerance</th>
                  <th className="px-2 py-2">Plus, if different</th>
                  <th className="px-2 py-2">Minus, if different</th>
                  <th className="px-2 py-2">Direction</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {study.rows.map((row) => (
                  <tr key={row.id} className="border-t border-line bg-panel">
                    <td className="px-2 py-1"><Input aria-label="Contributor name" value={row.name} onChange={(event) => save(patchRow(study, row.id, { name: event.target.value }))} /></td>
                    <td className="px-2 py-1"><StackCell label="Nominal" value={row.nominal} onChange={(nominal) => save(patchRow(study, row.id, { nominal }))} /></td>
                    <td className="px-2 py-1"><StackCell label="Tolerance" value={row.tolerance} minimum={0} onChange={(tolerance) => save(patchRow(study, row.id, { tolerance }))} /></td>
                    <td className="px-2 py-1"><StackCell label="Plus tolerance" value={row.plus ?? ''} minimum={0} optional onChange={(plus) => save(patchRow(study, row.id, { plus }))} /></td>
                    <td className="px-2 py-1"><StackCell label="Minus tolerance" value={row.minus ?? ''} minimum={0} optional onChange={(minus) => save(patchRow(study, row.id, { minus }))} /></td>
                    <td className="px-2 py-1">
                      <select aria-label="Direction" className="h-9 rounded-md border border-line bg-panel px-2" value={row.direction} onChange={(event) => save(patchRow(study, row.id, { direction: event.target.value === '-1' ? '-1' : '1' }))}>
                        <option value="1">Adds</option>
                        <option value="-1">Subtracts</option>
                      </select>
                    </td>
                    <td className="px-2 py-1"><button type="button" className="text-xs text-fail" onClick={() => save({ ...study, rows: study.rows.filter((entry) => entry.id !== row.id) })}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button variant="secondary" onClick={() => save({ ...study, rows: [...study.rows, { id: crypto.randomUUID(), name: '', nominal: '0', tolerance: '0', direction: '1' }] })}>Add contributor</Button>
          {error ? <Callout tone="warn">{error}</Callout> : null}
          {result ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <Result label={`Nominal (${study.unit})`} value={result.nominal.toFixed(4)} />
                <Result label="Worst case" value={`±${result.worst.toFixed(4)}`} detail={`${result.worstMin.toFixed(4)} to ${result.worstMax.toFixed(4)}`} />
                <Result label="RSS" value={`±${result.rss.toFixed(4)}`} detail={`${result.rssMin.toFixed(4)} to ${result.rssMax.toFixed(4)}. Dominant: ${result.dominant ?? '—'}`} />
              </div>
              <Shares study={study} />
              <Cloud study={study} />
            </>
          ) : null}
        </>
      ) : null}
    </Page>
  )
}

function Trace({ study, measured }: { study: StackStudy; measured: number | null }) {
  const trace = traceStack({ governing: study.governing, assumedCpk: study.assumedCpk, measuredCpk: measured })
  return <LimitBadge tone={trace.tone} word={study.governing === 'rss' ? 'RSS link' : 'Worst case'} detail={trace.message} />
}

function Shares({ study }: { study: StackStudy }) {
  const shares = shareRows(study)
  if (!shares) return null
  return (
    <ul className="text-sm text-muted">
      {shares.map((share) => <li key={share.name}>{share.name || 'Contributor'}: {(share.share * 100).toFixed(0)}% of RSS variance</li>)}
    </ul>
  )
}

function shareRows(study: StackStudy) {
  try {
    return stackShares(study.rows.map((row) => ({
      name: row.name || 'Contributor',
      nominal: parseLooseNumber(row.nominal, 'Nominal'),
      tolerance: parseLooseNumber(row.tolerance, 'Tolerance'),
      direction: row.direction === '-1' ? -1 as const : 1 as const,
    })))
  } catch {
    return null
  }
}

function Cloud({ study }: { study: StackStudy }) {
  const cloud = useMemo(() => {
    try {
      const rows = study.rows.map((row) => ({
        name: row.name || 'Contributor',
        nominal: parseLooseNumber(row.nominal, 'Nominal'),
        tolerance: parseLooseNumber(row.tolerance, 'Tolerance'),
        direction: row.direction === '-1' ? -1 as const : 1 as const,
      }))
      if (!rows.length) return null
      return monteCarloStack(rows, 2000, 11, 'uniform')
    } catch {
      return null
    }
  }, [study])
  if (!cloud) return null
  return <p className="text-sm text-muted">2000 uniform draws, seed 11. Mean {cloud.mean.toFixed(4)}, sample sigma {cloud.std.toFixed(4)}, 1st–99th {cloud.low.toFixed(4)} to {cloud.high.toFixed(4)} {study.unit}. A normal draw would treat each tolerance as ±3σ.</p>
}

function StackCell({ label, value, onChange, minimum, optional = false }: { label: string; value: string; onChange: (value: string) => void; minimum?: number; optional?: boolean }) {
  const message = !value.trim() && optional ? null : stackInputError(value, label, minimum)
  return (
    <div>
      <Input aria-label={label} aria-invalid={message != null} value={value} onChange={(event) => onChange(event.target.value)} />
      {message ? <p className="mt-1 text-xs text-fail">{message}</p> : null}
    </div>
  )
}

function Result({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel p-3">
      <p className="text-[11px] tracking-wide text-muted uppercase">{label}</p>
      <p className="num text-2xl">{value}</p>
      {detail ? <p className="text-xs text-muted">{detail}</p> : null}
    </div>
  )
}

function patchRow(study: StackStudy, id: string, patch: Partial<StackStudy['rows'][number]>): StackStudy {
  return { ...study, rows: study.rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) }
}

function emptyStudy(projectId: string): StackStudy {
  return { id: crypto.randomUUID(), projectId, name: 'Locating stack', unit: 'mm', governing: 'worst', assumedCpk: 1.33, cpkStudyId: '', fmeaId: '', rows: [] }
}

function exampleStudy(projectId: string): StackStudy {
  return {
    id: crypto.randomUUID(),
    projectId,
    name: 'Nest height',
    unit: 'mm',
    governing: 'rss',
    assumedCpk: 1.33,
    cpkStudyId: '',
    fmeaId: '',
    rows: [
      { id: crypto.randomUUID(), name: 'Plate thickness', nominal: '12', tolerance: '0.1', direction: '1' },
      { id: crypto.randomUUID(), name: 'Shim', nominal: '0.5', tolerance: '0.05', direction: '1' },
      { id: crypto.randomUUID(), name: 'Seat depth', nominal: '8', tolerance: '0.02', direction: '-1' },
    ],
  }
}
