import { useMemo, useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Callout, SafetyBadge } from '@/components/Readout'
import { Input } from '@/components/ui'
import { availableForTakt, demandForTakt, qualityForOee, taktAndOee } from '@/lib/oee'
import type { TaktRecord } from '@/lib/storage'
import { parseLooseNumber } from '@/lib/validate'
import { useApp } from '@/state/useApp'

const FIELDS: { key: keyof Omit<TaktRecord, 'projectId'>; label: string; hint: string }[] = [
  { key: 'availableMinutes', label: 'Available minutes', hint: 'Time the line can actually make parts.' },
  { key: 'demand', label: 'Demand, units', hint: 'Whole number of units required in that window.' },
  { key: 'plannedMinutes', label: 'Planned minutes', hint: 'Scheduled time, including planned stops.' },
  { key: 'runMinutes', label: 'Run minutes', hint: 'Time the station was actually running. Cannot exceed planned time.' },
  { key: 'idealSeconds', label: 'Ideal cycle, seconds', hint: 'Best sustained cycle, not a lucky one.' },
  { key: 'measuredSeconds', label: 'Measured cycle, seconds', hint: 'Optional. Blank uses the ideal cycle for the takt check.' },
  { key: 'totalCount', label: 'Total count', hint: 'Parts attempted.' },
  { key: 'goodCount', label: 'Good count', hint: 'Cannot exceed the total.' },
]

const EXAMPLE: Omit<TaktRecord, 'projectId'> = {
  availableMinutes: '480',
  demand: '240',
  plannedMinutes: '480',
  runMinutes: '432',
  idealSeconds: '60',
  measuredSeconds: '90',
  totalCount: '400',
  goodCount: '380',
}

export function TaktTab() {
  const { activeProjectId, takt, mutate } = useApp()
  const [solve, setSolve] = useState('takt')
  const [targetTakt, setTargetTakt] = useState('60')
  const [targetOee, setTargetOee] = useState('0.85')
  const record = (activeProjectId ? takt.find((row) => row.projectId === activeProjectId) : undefined) ?? {
    projectId: activeProjectId ?? '',
    ...emptyRecord(),
  }
  const save = (next: TaktRecord) => {
    if (!activeProjectId) return
    mutate((state) => ({ ...state, takt: [...state.takt.filter((row) => row.projectId !== activeProjectId), next] }))
  }
  const result = useMemo(() => {
    if (!record.availableMinutes.trim() && !record.demand.trim()) return { error: null as string | null, value: null }
    try {
      return { error: null as string | null, value: taktAndOee({
        availableMinutes: parseLooseNumber(record.availableMinutes, 'Available time'),
        demand: parseLooseNumber(record.demand, 'Demand'),
        plannedMinutes: parseLooseNumber(record.plannedMinutes, 'Planned time'),
        runMinutes: parseLooseNumber(record.runMinutes, 'Run time'),
        idealSeconds: parseLooseNumber(record.idealSeconds, 'Ideal cycle'),
        measuredSeconds: record.measuredSeconds.trim() ? parseLooseNumber(record.measuredSeconds, 'Measured cycle') : null,
        totalCount: parseLooseNumber(record.totalCount, 'Total count'),
        goodCount: parseLooseNumber(record.goodCount, 'Good count'),
      }) }
    } catch (caught) {
      return { error: caught instanceof Error ? caught.message : 'Check the inputs.', value: null }
    }
  }, [record.availableMinutes, record.demand, record.goodCount, record.idealSeconds, record.measuredSeconds, record.plannedMinutes, record.runMinutes, record.totalCount])

  if (!activeProjectId) return <Empty>Create a project before a takt check.</Empty>

  return (
    <Page
      kicker="Project"
      title="Takt and OEE"
      lede="Takt is available time divided by demand. OEE is availability × performance × quality. A station fits takt when the cycle you compare is at or under the takt time."
      actions={<button type="button" className="text-sm text-accent-2 underline-offset-2 hover:underline" onClick={() => save({ projectId: activeProjectId, ...EXAMPLE })}>Load example</button>}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Solve for
          <select className="mt-1 w-full rounded-md border border-line bg-panel px-2 py-2" aria-label="Solve for" value={solve} onChange={(event) => setSolve(event.target.value)}>
            <option value="takt">Takt and OEE</option>
            <option value="demand">Demand, from a target takt</option>
            <option value="available">Available minutes, from a target takt</option>
            <option value="quality">Quality, from a target OEE</option>
          </select>
        </label>
        {solve === 'demand' || solve === 'available' ? (
          <label className="text-sm">Target takt, seconds
            <Input className="mt-1" aria-label="Target takt" value={targetTakt} onChange={(event) => setTargetTakt(event.target.value)} />
          </label>
        ) : null}
        {solve === 'quality' ? (
          <label className="text-sm">Target OEE
            <Input className="mt-1" aria-label="Target OEE" value={targetOee} onChange={(event) => setTargetOee(event.target.value)} />
          </label>
        ) : null}
        {FIELDS.map((field) => (
          <label key={field.key} className="text-sm">
            {field.label}
            <Input className="mt-1" aria-describedby={`${field.key}-hint`} value={record[field.key]} onChange={(event) => save({ ...record, [field.key]: event.target.value })} />
            <span id={`${field.key}-hint`} className="mt-1 block text-xs text-muted">{field.hint}</span>
          </label>
        ))}
      </div>
      {result.error ? <Callout tone="warn">{result.error}</Callout> : result.value ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-panel p-4">
            <p className="text-[11px] tracking-wide text-muted uppercase">Takt</p>
            <p className="num text-3xl">{result.value.taktSeconds.toFixed(1)} s</p>
            <p className="text-sm text-muted">{result.value.taktMinutes.toFixed(2)} min per unit</p>
          </div>
          <div className="rounded-lg border border-line bg-panel p-4">
            <p className="text-[11px] tracking-wide text-muted uppercase">OEE</p>
            <p className="num text-3xl">{(result.value.oee * 100).toFixed(1)}%</p>
            <p className="text-sm text-muted">A {(result.value.availability * 100).toFixed(0)}% · P {(result.value.performance * 100).toFixed(0)}% · Q {(result.value.quality * 100).toFixed(0)}%</p>
          </div>
          <SafetyBadge
            sf={result.value.taktSeconds / Math.max(result.value.compareSeconds, 1e-9)}
            target={1}
            label="takt time against the cycle you are comparing"
          />
          {solve !== 'takt' ? (
            <SolvedTakt
              solve={solve}
              available={parseLooseNumber(record.availableMinutes, 'Available time')}
              demand={parseLooseNumber(record.demand, 'Demand')}
              availability={result.value.availability}
              performance={result.value.performance}
              total={parseLooseNumber(record.totalCount, 'Total count')}
              targetTakt={targetTakt}
              targetOee={targetOee}
            />
          ) : null}
          {result.value.warnings.map((warning) => <Callout key={warning} tone="warn">{warning}</Callout>)}
        </div>
      ) : null}
    </Page>
  )
}

function SolvedTakt({
  solve, available, demand, availability, performance, total, targetTakt, targetOee,
}: {
  solve: string
  available: number
  demand: number
  availability: number
  performance: number
  total: number
  targetTakt: string
  targetOee: string
}) {
  const takt = Number(targetTakt)
  const oee = Number(targetOee)
  if (solve === 'demand') {
    return <p className="text-sm">{takt > 0 ? `Demand ${demandForTakt(available, takt).toFixed(2)} units.` : 'Enter a positive target takt.'}</p>
  }
  if (solve === 'available') {
    return <p className="text-sm">{takt > 0 ? `Available time ${availableForTakt(demand, takt).toFixed(2)} minutes.` : 'Enter a positive target takt.'}</p>
  }
  if (!(oee > 0) || !(availability > 0) || !(performance > 0)) return <p className="text-sm">Enter a positive target OEE. Availability and performance have to be above zero.</p>
  const quality = qualityForOee(availability, performance, oee)
  return <p className="text-sm">Quality {(quality * 100).toFixed(1)}%. Good count {(quality * total).toFixed(2)}.</p>
}

function emptyRecord(): Omit<TaktRecord, 'projectId'> {
  return { availableMinutes: '', demand: '', plannedMinutes: '', runMinutes: '', idealSeconds: '', measuredSeconds: '', totalCount: '', goodCount: '' }
}
