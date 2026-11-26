import { useMemo, useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Callout, LimitBadge, limitTone } from '@/components/Readout'
import { KnownSwitch } from '@/components/InfoTip'
import { CellSelect, TextField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import { capability, parseMeasurements, sigmaForCpk, xbarR } from '@/lib/machine/spc'
import type { CpkStudy } from '@/lib/storage'
import { parseLooseNumber } from '@/lib/validate'
import { useApp } from '@/state/useApp'

export function CpkTab() {
  const { activeProjectId, cpk, stacks, mutate } = useApp()
  const studies = cpk.filter((study) => study.projectId === activeProjectId)
  const [activeId, setActiveId] = useState<string | null>(studies[0]?.id ?? null)
  const study = studies.find((entry) => entry.id === activeId) ?? studies[0] ?? null
  if (!activeProjectId) return <Empty>Create a project before a capability study.</Empty>
  const projectStacks = stacks.filter((entry) => entry.projectId === activeProjectId)
  const saveAll = (next: CpkStudy[]) => {
    mutate((state) => ({ ...state, cpk: [...state.cpk.filter((entry) => entry.projectId !== activeProjectId), ...next] }))
  }
  const save = (next: CpkStudy) => saveAll(studies.map((entry) => (entry.id === next.id ? next : entry)))

  return (
    <Page
      kicker="Project"
      title="Capability"
      lede="Paste measurements. Cp and Cpk use the sample standard deviation. A stack that governs by RSS has to point at one of these studies."
      actions={
        <Button variant="secondary" onClick={() => {
          const created = blankStudy(activeProjectId)
          saveAll([...studies, created])
          setActiveId(created.id)
        }}>New study</Button>
      }
    >
      {studies.length === 0 ? <Empty>No capability studies yet.</Empty> : (
        <CellSelect info={fieldNote('cpk.name')} label="Study" className="max-w-sm" value={study?.id} onChange={(event) => setActiveId(event.target.value)}>
            {studies.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </CellSelect>
      )}
      {study ? <StudyForm study={study} stacks={projectStacks} onChange={save} /> : null}
    </Page>
  )
}

function StudyForm({
  study,
  stacks,
  onChange,
}: {
  study: CpkStudy
  stacks: { id: string; name: string }[]
  onChange: (study: CpkStudy) => void
}) {
  const [groups, setGroups] = useState('1, 3\n2, 2')
  const chart = useMemo(() => {
    try {
      const subgroups = groups.split('\n').map((line) => line.split(/[,\s]+/).filter(Boolean).map(Number)).filter((row) => row.length)
      if (subgroups.length < 2) return null
      return xbarR(subgroups)
    } catch {
      return null
    }
  }, [groups])
  const result = useMemo(() => {
    try {
      const values = parseMeasurements(study.csv)
      const usl = parseLooseNumber(study.usl, 'USL')
      const lsl = parseLooseNumber(study.lsl, 'LSL')
      const target = study.evaluateTarget === false || !study.target.trim() ? undefined : parseLooseNumber(study.target, 'Target')
      const stats = capability(values, usl, lsl, target)
      const sigma = stats.cpk == null ? null : sigmaForCpk(stats.mean, usl, lsl, study.minimumCpk)
      return { ok: true as const, stats, sigma }
    } catch (error) {
      return { ok: false as const, error: error instanceof Error ? error.message : 'Check the study.' }
    }
  }, [study])

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Name" info={fieldNote('cpk.name')} value={study.name} onChange={(value) => onChange({ ...study, name: value })} />
        <CellSelect info={fieldNote('stack.study')} label="Linked stack" value={study.stackId} onChange={(event) => onChange({ ...study, stackId: event.target.value })}>
            <option value="">None</option>
            {stacks.map((stack) => <option key={stack.id} value={stack.id}>{stack.name}</option>)}
        </CellSelect>
        <TextField label="LSL" info={fieldNote('cpk.lsl')} value={study.lsl} onChange={(value) => onChange({ ...study, lsl: value })} />
        <TextField label="USL" info={fieldNote('cpk.usl')} value={study.usl} onChange={(value) => onChange({ ...study, usl: value })} />
        <KnownSwitch on={study.evaluateTarget !== false} onChange={(on) => onChange({ ...study, evaluateTarget: on ? undefined : false })}>
          <TextField label="Target, optional" info={fieldNote('cpk.target')} value={study.target} onChange={(value) => onChange({ ...study, target: value })} disabled={study.evaluateTarget === false} />
          {study.evaluateTarget === false ? <p className="text-xs text-muted">Target: Not evaluated (input off).</p> : null}
        </KnownSwitch>
        <TextField label="Cpk limit" info={fieldNote('cpk.limit')} value={String(study.minimumCpk)} onChange={(value) => onChange({ ...study, minimumCpk: Number(value) || study.minimumCpk })} />
      </div>
      <TextField label="Measurements" info={fieldNote('cpk.data')} multiline value={study.csv} onChange={(value) => onChange({ ...study, csv: value })} />
      {result.ok ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="n" value={String(result.stats.n)} />
          <Stat label="Mean" value={result.stats.mean.toFixed(4)} />
          <Stat label="Sigma" value={result.stats.sigma.toFixed(4)} />
          <Stat label="Cp" value={result.stats.cp?.toFixed(3) ?? '—'} />
          <Stat label="Cpk" value={result.stats.cpk?.toFixed(3) ?? '—'} />
          <Stat label="Cpm" value={result.stats.cpm?.toFixed(3) ?? '—'} />
        </div>
      ) : <Callout tone="warn">{result.error}</Callout>}
      {result.ok && result.stats.cpk != null ? (
        <LimitBadge
          tone={limitTone(result.stats.cpk, study.minimumCpk)}
          word="Cpk"
          detail={`Cpk ${result.stats.cpk.toFixed(2)} against ${study.minimumCpk.toFixed(2)}. Sample sigma, n = ${result.stats.n}. ${result.sigma != null ? `Sigma must stay under ${result.sigma.toFixed(4)} to hold that Cpk at this mean.` : ''}`}
        />
      ) : null}
      {result.ok ? result.stats.warnings.map((warning) => <Callout key={warning}>{warning}</Callout>) : null}
      <TextField label="Subgroups for an X̄-R chart, one line each" info={fieldNote('cpk.groups')} multiline value={groups} onChange={setGroups} />
      {chart ? <p className="text-sm">X̄ {chart.xbar.toFixed(3)} · UCL {chart.ucl.toFixed(3)} · LCL {chart.lcl.toFixed(3)} · R̄ {chart.rbar.toFixed(3)}</p> : <p className="text-sm text-muted">Subgroups need two to five points each, and at least two lines.</p>}
      <p className="text-xs text-muted">
        NIST process capability:{' '}
        <a className="text-accent-2 underline-offset-2 hover:underline" href="https://www.itl.nist.gov/div898/handbook/pmc/section1/pmc16.htm" target="_blank" rel="noreferrer">handbook chapter</a>.
        Normality is not proved by a Cpk.
      </p>
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel p-3">
      <p className="text-[11px] tracking-wide text-muted uppercase">{label}</p>
      <p className="num text-2xl">{value}</p>
    </div>
  )
}

function blankStudy(projectId: string): CpkStudy {
  return {
    id: crypto.randomUUID(),
    projectId,
    name: 'Nest height',
    usl: '10.5',
    lsl: '9.5',
    target: '10',
    csv: '9.8\n9.9\n10\n10.1\n10.2',
    stackId: '',
    minimumCpk: 1.33,
  }
}
