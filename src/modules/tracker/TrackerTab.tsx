import { useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Callout } from '@/components/Readout'
import { Button, Input, Segmented, SelectBox } from '@/components/ui'
import { checklistProgress, completionRollup } from '@/lib/checklistProgress'
import { CHECKLISTS } from '@/data/checklists'
import { actionPriority } from '@/lib/fmea'
import { projectProgress } from '@/lib/progress'
import { criticalPath } from '@/lib/schedule'
import type { GanttTask, TodoItem } from '@/lib/storage'
import { useApp } from '@/state/useApp'

export function TrackerTab() {
  const { activeProjectId, todos, gantt, fmea, risks, checks, mutate } = useApp()
  const [view, setView] = useState('todos')
  if (!activeProjectId) return <Empty>Create a project before the tracker.</Empty>
  const items = todos.filter((todo) => todo.projectId === activeProjectId)
  const tasks = gantt.filter((task) => task.projectId === activeProjectId)
  const findings = fmea.filter((row) => row.projectId === activeProjectId && row.status !== 'closed' && (actionPriority(row.severity, row.occurrence, row.detection) === 'H' || row.severity >= 9)).length
  const highRisks = risks.filter((risk) => risk.projectId === activeProjectId && risk.status !== 'closed' && risk.impact === 'high').length
  const progress = projectProgress({ todos: items, openHighFindings: findings, openHighRisks: highRisks })
  const lists = checklistProgress(CHECKLISTS.flatMap((list) => list.items.map((item) => ({
    mark: checks.find((entry) => entry.projectId === activeProjectId && entry.listId === list.id && entry.itemId === item.id)?.mark ?? 'open',
  }))))
  const rolled = completionRollup(progress.shown, lists.percent)
  const saveTodos = (next: TodoItem[]) => mutate((state) => ({ ...state, todos: [...state.todos.filter((todo) => todo.projectId !== activeProjectId), ...next] }))
  const saveTasks = (next: GanttTask[]) => mutate((state) => ({ ...state, gantt: [...state.gantt.filter((task) => task.projectId !== activeProjectId), ...next] }))
  const shown = view === 'revisit' ? items.filter((todo) => todo.revisit) : items

  return (
    <Page
      kicker="Project"
      title="Tracker"
      lede="To-dos, a revisit list, and a simple schedule. Completion is the share of to-dos that are done. It will not show 100% while a high PFMEA finding or a high risk is still open."
      actions={
        view === 'schedule' ? (
          <Button variant="secondary" onClick={() => saveTasks(exampleTasks(activeProjectId))}>Load schedule</Button>
        ) : (
          <Button variant="secondary" onClick={() => saveTodos([...items, { id: crypto.randomUUID(), projectId: activeProjectId, title: '', group: 'General', done: false, revisit: view === 'revisit' }])}>Add to-do</Button>
        )
      }
    >
      <div className="rounded-lg border border-line bg-panel p-4">
        <p className="text-[11px] tracking-wide text-muted uppercase">Shown completion</p>
        <p className={`num text-4xl ${progress.held ? 'text-warn' : 'text-ink'}`}>{progress.shown.toFixed(0)}%</p>
        <p className="text-sm text-muted">{progress.done} of {progress.total} to-dos done. Checklist {lists.closed} of {lists.total}. Rollup {rolled.toFixed(0)}%.</p>
        {progress.reason ? <div className="mt-2"><Callout tone="warn">{progress.reason}</Callout></div> : null}
      </div>
      <Segmented
        label="Tracker view"
        value={view}
        onChange={setView}
        options={[{ value: 'todos', label: 'To-dos' }, { value: 'revisit', label: 'Revisit' }, { value: 'schedule', label: 'Schedule' }]}
      />
      {view === 'schedule' ? <Gantt projectId={activeProjectId} tasks={tasks} onChange={saveTasks} /> : (
        shown.length === 0 ? <Empty>{view === 'revisit' ? 'Nothing is flagged to revisit.' : 'No to-dos yet.'}</Empty> : (
          <ul className="space-y-2">
            {shown.map((todo) => (
              <li key={todo.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2">
                <input aria-label={`Done: ${todo.title || 'to-do'}`} type="checkbox" checked={todo.done} onChange={(event) => saveTodos(items.map((entry) => entry.id === todo.id ? { ...entry, done: event.target.checked } : entry))} />
                <Input aria-label="To-do" className="min-w-40 flex-1" value={todo.title} onChange={(event) => saveTodos(items.map((entry) => entry.id === todo.id ? { ...entry, title: event.target.value } : entry))} />
                <Input aria-label="Group" className="w-28" value={todo.group} onChange={(event) => saveTodos(items.map((entry) => entry.id === todo.id ? { ...entry, group: event.target.value } : entry))} />
                <label className="flex items-center gap-1 text-xs text-muted">
                  <input type="checkbox" checked={todo.revisit} onChange={(event) => saveTodos(items.map((entry) => entry.id === todo.id ? { ...entry, revisit: event.target.checked } : entry))} />
                  Revisit
                </label>
                <button type="button" className="text-xs text-fail" onClick={() => saveTodos(items.filter((entry) => entry.id !== todo.id))}>Remove</button>
              </li>
            ))}
          </ul>
        )
      )}
    </Page>
  )
}

function Gantt({ projectId, tasks, onChange }: { projectId: string; tasks: GanttTask[]; onChange: (tasks: GanttTask[]) => void }) {
  const dated = tasks.filter((task) => /^\d{4}-\d{2}-\d{2}$/.test(task.start) && /^\d{4}-\d{2}-\d{2}$/.test(task.end) && task.end >= task.start)
  const start = dated.length ? Math.min(...dated.map((task) => Date.parse(task.start))) : 0
  const end = dated.length ? Math.max(...dated.map((task) => Date.parse(task.end))) : 1
  const span = Math.max(1, end - start)
  let path: ReturnType<typeof criticalPath> | null = null
  let pathError: string | null = null
  if (dated.length) {
    try {
      path = criticalPath(dated.map((task) => ({
        id: task.id,
        name: task.name,
        duration: Math.max(1, Math.round((Date.parse(task.end) - Date.parse(task.start)) / 86_400_000)),
        predecessorId: task.predecessorId,
      })))
    } catch (caught) {
      pathError = caught instanceof Error ? caught.message : 'Check the schedule.'
    }
  }
  return (
    <div className="space-y-3">
      {pathError ? <Callout tone="warn">{pathError}</Callout> : null}
      {path ? <p className="text-sm text-muted">Project length {path.duration} day{path.duration === 1 ? '' : 's'}. Critical path: {path.criticalIds.map((id) => tasks.find((task) => task.id === id)?.name || id).join(' → ') || 'none'}.</p> : null}
      {tasks.length === 0 ? <Empty>No schedule bars yet.</Empty> : null}
      {tasks.map((task) => {
        const bad = task.start && task.end && task.end < task.start
        const left = dated.length && !bad ? ((Date.parse(task.start) - start) / span) * 100 : 0
        const width = dated.length && !bad ? Math.max(2, ((Date.parse(task.end) - Date.parse(task.start)) / span) * 100) : 0
        const critical = path?.criticalIds.includes(task.id) ?? false
        const timing = path?.tasks.find((entry) => entry.id === task.id)
        const dateError = !task.start || !task.end ? 'Start and end are required.' : task.end < task.start ? 'End date is before the start date.' : null
        return (
          <div key={task.id} className="rounded-lg border border-line bg-panel p-3">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_9.5rem_9.5rem]">
              <Input aria-label="Task name" value={task.name} onChange={(event) => onChange(tasks.map((entry) => entry.id === task.id ? { ...entry, name: event.target.value } : entry))} />
              <Input aria-label="Start date" type="date" value={task.start} onChange={(event) => onChange(tasks.map((entry) => entry.id === task.id ? { ...entry, start: event.target.value } : entry))} />
              <Input aria-label="End date" type="date" value={task.end} onChange={(event) => onChange(tasks.map((entry) => entry.id === task.id ? { ...entry, end: event.target.value } : entry))} />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <SelectBox aria-label={`Predecessor for ${task.name || 'task'}`} value={task.predecessorId} onChange={(event) => onChange(tasks.map((entry) => entry.id === task.id ? { ...entry, predecessorId: event.target.value } : entry))}>
                <option value="">No predecessor</option>
                {tasks.filter((entry) => entry.id !== task.id).map((entry) => <option key={entry.id} value={entry.id}>{entry.name || 'Untitled'}</option>)}
              </SelectBox>
              <button type="button" className="shrink-0 rounded-md px-1 text-xs text-fail focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2" onClick={() => onChange(tasks.filter((entry) => entry.id !== task.id).map((entry) => entry.predecessorId === task.id ? { ...entry, predecessorId: '' } : entry))}>Remove</button>
            </div>
            {dateError ? <p className="mt-1 text-xs text-fail">{dateError}</p> : (
              <div className="mt-2 h-3 rounded bg-panel-2" role="img" aria-label={`${task.name || 'Task'}${critical ? ', on the critical path' : ''}${timing ? `, slack ${timing.slack} days` : ''}`}>
                <div className={`h-3 rounded ${critical ? 'bg-fail' : 'bg-accent'}`} style={{ marginLeft: `${left}%`, width: `${width}%` }} />
              </div>
            )}
            {timing && !dateError ? <p className={`mt-1 text-xs ${critical ? 'text-fail' : 'text-muted'}`}>{critical ? 'On the critical path. ' : ''}Early day {timing.es} to {timing.ef}. Slack {timing.slack} day{timing.slack === 1 ? '' : 's'}.</p> : null}
          </div>
        )
      })}
      <Button variant="secondary" onClick={() => onChange([...tasks, { id: crypto.randomUUID(), projectId, name: 'New task', start: iso(0), end: iso(7), predecessorId: '' }])}>Add bar</Button>
    </div>
  )
}

function iso(offset: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}

function exampleTasks(projectId: string): GanttTask[] {
  const names = ['Design', 'Buy', 'Fab', 'Assemble', 'Debug', 'Buyoff']
  const ids = names.map(() => crypto.randomUUID())
  return names.map((name, index) => ({
    id: ids[index],
    projectId,
    name,
    start: iso(index * 7),
    end: iso(index * 7 + 6),
    predecessorId: index === 0 ? '' : ids[index - 1],
  }))
}
