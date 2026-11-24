import { Empty, Page } from '@/components/Page'
import { Button, Input } from '@/components/ui'
import type { FaiRow } from '@/lib/storage'
import { useApp } from '@/state/useApp'

export function FaiTab() {
  const { activeProjectId, fai, mutate } = useApp()
  if (!activeProjectId) return <Empty>Create a project before a buyoff sheet.</Empty>
  const rows = fai.filter((row) => row.projectId === activeProjectId)
  const save = (next: FaiRow[]) => {
    mutate((state) => ({ ...state, fai: [...state.fai.filter((row) => row.projectId !== activeProjectId), ...next] }))
  }
  return (
    <Page
      kicker="Project"
      title="Buyoff"
      lede="Characteristics you will measure on the first machine. Spec, as-built, gauge, and a pass or fail. This is an accountability list, not an AS9102 form."
      actions={<Button variant="secondary" onClick={() => save([...rows, blank(activeProjectId)])}>Add characteristic</Button>}
    >
      {rows.length === 0 ? <Empty>No characteristics yet. Add the ones a buyoff would balloon.</Empty> : (
        <div className="space-y-3">
          {rows.map((row) => (
            <article key={row.id} className="grid gap-2 rounded-lg border border-line bg-panel p-3 sm:grid-cols-5">
              <Input aria-label="Characteristic" placeholder="Characteristic" value={row.characteristic} onChange={(event) => save(patch(rows, row.id, { characteristic: event.target.value }))} />
              <Input aria-label="Spec" placeholder="Spec" value={row.spec} onChange={(event) => save(patch(rows, row.id, { spec: event.target.value }))} />
              <Input aria-label="Actual" placeholder="Actual" value={row.actual} onChange={(event) => save(patch(rows, row.id, { actual: event.target.value }))} />
              <Input aria-label="Gauge" placeholder="Gauge" value={row.gauge} onChange={(event) => save(patch(rows, row.id, { gauge: event.target.value }))} />
              <div className="flex gap-2">
                <select aria-label="Result" className="h-9 flex-1 rounded-md border border-line bg-panel px-2" value={row.result} onChange={(event) => save(patch(rows, row.id, { result: event.target.value as FaiRow['result'] }))}>
                  <option value="open">Open</option>
                  <option value="pass">Pass</option>
                  <option value="fail">Fail</option>
                </select>
                <button type="button" className="text-xs text-fail" onClick={() => save(rows.filter((entry) => entry.id !== row.id))}>Remove</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </Page>
  )
}

function blank(projectId: string): FaiRow {
  return { id: crypto.randomUUID(), projectId, characteristic: '', spec: '', actual: '', gauge: '', result: 'open' }
}

function patch(rows: FaiRow[], id: string, next: Partial<FaiRow>): FaiRow[] {
  return rows.map((row) => (row.id === id ? { ...row, ...next } : row))
}
