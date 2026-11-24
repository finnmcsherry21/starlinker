import { useMemo } from 'react'
import { Empty, Page } from '@/components/Page'
import { Callout, SafetyBadge } from '@/components/Readout'
import { Input } from '@/components/ui'
import { taktAndOee } from '@/lib/oee'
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
          {result.value.warnings.map((warning) => <Callout key={warning} tone="warn">{warning}</Callout>)}
        </div>
      ) : null}
    </Page>
  )
}

function emptyRecord(): Omit<TaktRecord, 'projectId'> {
  return { availableMinutes: '', demand: '', plannedMinutes: '', runMinutes: '', idealSeconds: '', measuredSeconds: '', totalCount: '', goodCount: '' }
}
