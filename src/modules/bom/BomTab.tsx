import { useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Callout } from '@/components/Readout'
import { InfoTip } from '@/components/InfoTip'
import { CellInput, CellSelect } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import { bomRollup, lineExtended } from '@/lib/bom'
import { processEstimate, processIdFromLabel } from '@/lib/processAdvisor'
import { parseCsv, toCsv } from '@/lib/csv'
import { downloadBlob } from '@/lib/backup'
import type { BomLine } from '@/lib/storage'
import { parseLooseNumber, requireFinite } from '@/lib/validate'
import { useApp } from '@/state/useApp'

const HEADERS = ['description', 'partNumber', 'vendor', 'qty', 'unitCost', 'massEachKg', 'material', 'process', 'source', 'parentId']

export function BomTab() {
  const { activeProjectId, bom, mutate } = useApp()
  const [error, setError] = useState<string | null>(null)
  const lines = bom.filter((line) => line.projectId === activeProjectId)
  if (!activeProjectId) return <Empty>Create a project before building a BOM.</Empty>

  const save = (next: BomLine[]) => {
    mutate((state) => ({ ...state, bom: [...state.bom.filter((line) => line.projectId !== activeProjectId), ...next] }))
  }
  const update = (id: string, patch: Partial<BomLine>) => save(lines.map((line) => (line.id === id ? { ...line, ...patch } : line)))

  let totals = { cost: 0, mass: 0, count: lines.length }
  let totalError: string | null = null
  try {
    totals = bomRollup(lines)
  } catch (caught) {
    totalError = caught instanceof Error ? caught.message : 'Check the numbers.'
  }

  return (
    <Page
      kicker="Project"
      title="BOM"
      lede="Line items for this tool. A child quantity is per one parent, and the parent quantity multiplies it. Costs are whatever you type. Nothing here is a company price file."
      actions={
        <>
          <Button variant="secondary" onClick={() => save([...lines, blank(activeProjectId)])}>Add line</Button>
          <Button variant="secondary" onClick={() => save(example(activeProjectId))}>Load example</Button>
          <Button variant="secondary" onClick={() => downloadBlob('bench-bom.csv', new Blob([toCsv(HEADERS, lines.map(toRow))], { type: 'text/csv' }))}>Export CSV</Button>
        </>
      }
    >
      <div className="block text-sm">
        <span className="inline-flex items-center gap-1">Import CSV <InfoTip {...fieldNote('bom.import')} /></span>
        <input
          className="mt-1 block text-sm"
          aria-label="Import CSV"
          type="file"
          accept=".csv,text/csv"
          onChange={async (event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            try {
              const rows = parseCsv(await file.text())
              save(rows.map((row) => fromRow(activeProjectId, row)))
              setError(null)
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : 'Could not read that CSV.')
            }
          }}
        />
      </div>
      {error || totalError ? <Callout tone="warn">{error ?? totalError}</Callout> : null}
      {lines.length === 0 ? <Empty>No lines yet. Add one, or load the fixture example.</Empty> : (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-panel-2 text-[11px] tracking-wide text-muted uppercase">
              <tr>
                {['Description', 'Part no.', 'Vendor', 'Qty', 'Unit cost', 'Mass kg', 'Material', 'Process', 'In assembly', 'Make/buy', ''].map((label) => (
                  <th key={label} className="px-2 py-2 font-medium">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => {
                const extended = safeExtend(line)
                return (
                  <tr key={line.id} className="border-t border-line bg-panel">
                    <td className="px-2 py-1"><CellInput info={fieldNote('bom.description')} label="Description" value={line.description} onChange={(event) => update(line.id, { description: event.target.value })} /></td>
                    <td className="px-2 py-1"><CellInput info={fieldNote('bom.part')} label="Part number" value={line.partNumber} onChange={(event) => update(line.id, { partNumber: event.target.value })} /></td>
                    <td className="px-2 py-1"><CellInput info={fieldNote('bom.vendor')} label="Vendor" value={line.vendor} onChange={(event) => update(line.id, { vendor: event.target.value })} /></td>
                    <td className="px-2 py-1"><Num note="bom.qty" label="Quantity" value={line.qty} onChange={(qty) => update(line.id, { qty })} /></td>
                    <td className="px-2 py-1"><Num note="bom.cost" label="Unit cost" value={line.unitCost} onChange={(unitCost) => update(line.id, { unitCost })} /></td>
                    <td className="px-2 py-1"><Num note="bom.mass" label="Mass each" value={line.massEachKg} onChange={(massEachKg) => update(line.id, { massEachKg })} /></td>
                    <td className="px-2 py-1"><CellInput info={fieldNote('bom.material')} label="Material" value={line.material} onChange={(event) => update(line.id, { material: event.target.value })} /></td>
                    <td className="px-2 py-1">
                      <CellInput info={fieldNote('bom.process')} label="Process" value={line.process} onChange={(event) => update(line.id, { process: event.target.value })} />
                      <ProcessEstimate line={line} onUse={(unitCost) => update(line.id, { unitCost, source: 'make' })} />
                    </td>
                    <td className="px-2 py-1">
                      <CellSelect info={fieldNote('bom.parent')} label="Parent assembly" className="max-w-36" value={line.parentId} onChange={(event) => update(line.id, { parentId: event.target.value })}>
                        <option value="">Top level</option>
                        {lines.filter((entry) => entry.id !== line.id && !isUnder(lines, line.id, entry.id)).map((entry) => (
                          <option key={entry.id} value={entry.id}>{entry.description || 'Untitled'}</option>
                        ))}
                      </CellSelect>
                    </td>
                    <td className="px-2 py-1">
                      <CellSelect info={fieldNote('bom.source')} label="Make or buy" value={line.source} onChange={(event) => update(line.id, { source: event.target.value === 'make' ? 'make' : 'buy' })}>
                        <option value="buy">Buy</option>
                        <option value="make">Make</option>
                      </CellSelect>
                    </td>
                    <td className="px-2 py-1 text-right">
                      <div className="num text-xs text-muted">{extended ? `$${extended.cost.toFixed(2)}` : '—'}</div>
                      <button type="button" className="text-xs text-fail" onClick={() => save(lines.filter((entry) => entry.id !== line.id).map((entry) => entry.parentId === line.id ? { ...entry, parentId: '' } : entry))}>Remove</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="num text-sm">
        {lines.length} lines · ${totals.cost.toFixed(2)} · {totals.mass.toFixed(3)} kg
      </p>
    </Page>
  )
}

function isUnder(lines: BomLine[], ancestorId: string, id: string): boolean {
  const seen = new Set<string>()
  let current = lines.find((line) => line.id === id)
  while (current?.parentId) {
    if (current.parentId === ancestorId || seen.has(current.id)) return true
    seen.add(current.id)
    current = lines.find((line) => line.id === current?.parentId)
  }
  return false
}

function Num({ label, note, value, onChange }: { label: string; note: string; value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState(String(value))
  const [message, setMessage] = useState<string | null>(null)
  return (
    <div>
      <CellInput
        info={fieldNote(note)}
        label={label}
        aria-invalid={message != null}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          try {
            const next = requireFinite(label, parseLooseNumber(event.target.value, label), { min: 0 })
            setMessage(null)
            onChange(next)
          } catch (caught) {
            setMessage(caught instanceof Error ? caught.message : 'Enter a number ≥ 0.')
          }
        }}
      />
      {message ? <p className="mt-1 text-xs text-fail">{message}</p> : null}
    </div>
  )
}

function safeExtend(line: BomLine) {
  try {
    return lineExtended(line)
  } catch {
    return null
  }
}

function ProcessEstimate({ line, onUse }: { line: BomLine; onUse: (unitCost: number) => void }) {
  const id = processIdFromLabel(line.process)
  if (!id || !(line.qty >= 1)) return null
  const estimate = estimateOrNull(id, line.qty)
  if (!estimate) return null
  return (
    <button type="button" className="mt-1 text-left text-xs text-accent-2 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2" onClick={() => onUse(Number(estimate.unit.toFixed(2)))}>
      Use {estimate.unit.toFixed(0)} each from the {id} model
    </button>
  )
}

function estimateOrNull(id: string, quantity: number) {
  try {
    return processEstimate(id, quantity)
  } catch {
    return null
  }
}

function blank(projectId: string): BomLine {
  return { id: crypto.randomUUID(), projectId, description: '', partNumber: '', vendor: '', qty: 1, unitCost: 0, massEachKg: 0, material: '', process: '', source: 'buy', parentId: '' }
}

function example(projectId: string): BomLine[] {
  return [
    { ...blank(projectId), description: '1515 extrusion, 600 mm', partNumber: '1515-600', vendor: 'extrusion catalog', qty: 4, unitCost: 18, massEachKg: 1.71, material: '6063-T6', process: 'cut', source: 'buy' },
    { ...blank(projectId), description: 'Nest plate, 150 × 80 × 12', partNumber: 'NEST-01', vendor: 'shop', qty: 1, unitCost: 85, massEachKg: 0.39, material: '6061-T6', process: 'mill', source: 'make' },
    { ...blank(projectId), description: 'M8 × 20 socket head', partNumber: 'M8-20', vendor: 'fastener catalog', qty: 16, unitCost: 0.35, massEachKg: 0.012, material: 'class 10.9', process: 'buy', source: 'buy' },
  ]
}

function toRow(line: BomLine): Record<string, string> {
  return {
    description: line.description,
    partNumber: line.partNumber,
    vendor: line.vendor,
    qty: String(line.qty),
    unitCost: String(line.unitCost),
    massEachKg: String(line.massEachKg),
    material: line.material,
    process: line.process,
    source: line.source,
    parentId: line.parentId,
  }
}

function fromRow(projectId: string, row: Record<string, string>): BomLine {
  return {
    ...blank(projectId),
    description: row.description ?? '',
    partNumber: row.partNumber ?? '',
    vendor: row.vendor ?? '',
    qty: requireFinite('Quantity', parseLooseNumber(row.qty ?? '', 'Quantity'), { min: 0 }),
    unitCost: requireFinite('Unit cost', parseLooseNumber(row.unitCost ?? '0', 'Unit cost'), { min: 0 }),
    massEachKg: requireFinite('Mass each', parseLooseNumber(row.massEachKg ?? '0', 'Mass each'), { min: 0 }),
    material: row.material ?? '',
    process: row.process ?? '',
    source: row.source === 'make' ? 'make' : 'buy',
    parentId: row.parentId ?? '',
  }
}
