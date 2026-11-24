import { useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Callout } from '@/components/Readout'
import { Button, Input, Segmented, SelectBox } from '@/components/ui'
import { checklistProgress, completionRollup } from '@/lib/checklistProgress'
import { CHECKLISTS } from '@/data/checklists'
import { actionPriority } from '@/lib/fmea'
import { projectProgress } from '@/lib/progress'
import { criticalPath, dateAtWorkingIndex, type DependencyType } from '@/lib/schedule'
import type { GanttTask, TaskDependency, TodoItem } from '@/lib/storage'
import { useApp } from '@/state/useApp'

export function TrackerTab() {
  const { activeProjectId, activeProject, todos, gantt, fmea, risks, checks, mutate } = useApp()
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
      {view === 'schedule' ? (
        <Gantt
          projectId={activeProjectId}
          tasks={tasks}
          anchor={activeProject?.scheduleStart || tasks.find((task) => /^\d{4}-\d{2}-\d{2}$/.test(task.start))?.start || iso(0)}
          holidays={activeProject?.holidays ?? ''}
          onAnchor={(scheduleStart) => mutate((state) => ({ ...state, projects: state.projects.map((project) => project.id === activeProjectId ? { ...project, scheduleStart } : project) }))}
          onHolidays={(holidays) => mutate((state) => ({ ...state, projects: state.projects.map((project) => project.id === activeProjectId ? { ...project, holidays } : project) }))}
          onChange={saveTasks}
        />
      ) : (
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

function Gantt({
  projectId,
  tasks,
  anchor,
  holidays,
  onAnchor,
  onHolidays,
  onChange,
}: {
  projectId: string
  tasks: GanttTask[]
  anchor: string
  holidays: string
  onAnchor: (value: string) => void
  onHolidays: (value: string) => void
  onChange: (tasks: GanttTask[]) => void
}) {
  const holidayList = holidays.split(/\n/).map((line) => line.trim()).filter((line) => /^\d{4}-\d{2}-\d{2}$/.test(line))
  let path: ReturnType<typeof criticalPath> | null = null
  let pathError: string | null = null
  if (tasks.length) {
    try {
      path = criticalPath(tasks.map((task) => ({
        id: task.id,
        name: task.name,
        duration: task.milestone ? 0 : task.duration,
        milestone: task.milestone,
        predecessors: task.predecessors,
      })))
    } catch (caught) {
      pathError = caught instanceof Error ? caught.message : 'Check the schedule.'
    }
  }
  const span = Math.max(1, path?.duration ?? 1)
  const placed = path && /^\d{4}-\d{2}-\d{2}$/.test(anchor)
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <label className="text-sm">Schedule start
          <Input className="mt-1" aria-label="Schedule start" type="date" value={anchor} onChange={(event) => onAnchor(event.target.value)} />
        </label>
        <label className="text-sm">Holidays, one YYYY-MM-DD per line
          <textarea className="mt-1 min-h-16 w-full rounded-md border border-line bg-panel px-2 py-1 font-mono text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2" aria-label="Holidays" value={holidays} onChange={(event) => onHolidays(event.target.value)} />
        </label>
      </div>
      <p className="text-xs text-muted">Durations are working days. Saturday and Sunday are skipped, and so is each holiday. A milestone has no duration.</p>
      {pathError ? <Callout tone="warn">{pathError}</Callout> : null}
      {path ? <p className="text-sm text-muted">Project length {path.duration} working day{path.duration === 1 ? '' : 's'}. Critical path: {path.criticalIds.map((id) => tasks.find((task) => task.id === id)?.name || id).join(' → ') || 'none'}.</p> : null}
      {tasks.length === 0 ? <Empty>No schedule bars yet.</Empty> : null}
      {tasks.map((task) => {
        const timing = path?.tasks.find((entry) => entry.id === task.id)
        const critical = path?.criticalIds.includes(task.id) ?? false
        const left = timing ? (timing.es / span) * 100 : 0
        const width = timing ? Math.max(task.milestone ? 1.5 : 2, ((timing.ef - timing.es) / span) * 100) : 0
        const start = placed && timing ? dateAtWorkingIndex(anchor, timing.es, holidayList) : task.start
        const finish = placed && timing ? dateAtWorkingIndex(anchor, timing.ef, holidayList) : task.end
        return (
          <div key={task.id} className="rounded-lg border border-line bg-panel p-3">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_auto]">
              <Input aria-label="Task name" value={task.name} onChange={(event) => patchTask(tasks, task.id, { name: event.target.value }, onChange)} />
              <label className="text-xs text-muted">Working days
                <Input aria-label={`Duration for ${task.name || 'task'}`} className="mt-1" inputMode="numeric" disabled={task.milestone} value={task.milestone ? '0' : String(task.duration)} onChange={(event) => {
                  const duration = Number(event.target.value)
                  if (!Number.isFinite(duration) || duration < 1) return
                  patchTask(tasks, task.id, { duration }, onChange)
                }} />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={task.milestone} onChange={(event) => patchTask(tasks, task.id, { milestone: event.target.checked, duration: event.target.checked ? 0 : Math.max(1, task.duration) }, onChange)} />
                Milestone
              </label>
            </div>
            <ul className="mt-2 space-y-2">
              {task.predecessors.map((link, index) => (
                <li key={`${link.predecessorId}-${index}`} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_6rem_auto]">
                  <SelectBox aria-label={`Predecessor ${index + 1} for ${task.name || 'task'}`} value={link.predecessorId} onChange={(event) => replaceLink(tasks, task, index, { ...link, predecessorId: event.target.value }, onChange)}>
                    <option value="">Choose a task</option>
                    {tasks.filter((entry) => entry.id !== task.id).map((entry) => <option key={entry.id} value={entry.id}>{entry.name || 'Untitled'}</option>)}
                  </SelectBox>
                  <SelectBox aria-label={`Dependency type ${index + 1}`} value={link.type} onChange={(event) => replaceLink(tasks, task, index, { ...link, type: event.target.value as DependencyType }, onChange)}>
                    <option value="FS">FS</option>
                    <option value="SS">SS</option>
                    <option value="FF">FF</option>
                    <option value="SF">SF</option>
                  </SelectBox>
                  <Input aria-label={`Lag days ${index + 1}`} inputMode="numeric" value={String(link.lag)} onChange={(event) => {
                    const lag = Number(event.target.value)
                    if (!Number.isFinite(lag)) return
                    replaceLink(tasks, task, index, { ...link, lag }, onChange)
                  }} />
                  <button type="button" className="text-xs text-fail focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2" onClick={() => patchTask(tasks, task.id, { predecessors: task.predecessors.filter((_, linkIndex) => linkIndex !== index) }, onChange)}>Remove link</button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => patchTask(tasks, task.id, { predecessors: [...task.predecessors, { predecessorId: '', type: 'FS', lag: 0 }] }, onChange)}>Add predecessor</Button>
              <button type="button" className="text-xs text-fail focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2" onClick={() => onChange(tasks.filter((entry) => entry.id !== task.id).map((entry) => ({ ...entry, predecessors: entry.predecessors.filter((link) => link.predecessorId !== task.id) })))}>Remove task</button>
            </div>
            {timing ? (
              <div className="mt-2 h-3 rounded bg-panel-2" role="img" aria-label={`${task.name || 'Task'}${task.milestone ? ', milestone' : ''}${critical ? ', on the critical path' : ''}, slack ${timing.slack} working days`}>
                <div className={`h-3 rounded ${critical ? 'bg-fail' : 'bg-accent'}`} style={{ marginLeft: `${left}%`, width: `${width}%` }} />
              </div>
            ) : null}
            {timing ? <p className={`mt-1 text-xs ${critical ? 'text-fail' : 'text-muted'}`}>{critical ? 'On the critical path. ' : ''}{start} → {finish}. Early day {timing.es} to {timing.ef}. Slack {timing.slack} working day{timing.slack === 1 ? '' : 's'}.</p> : null}
          </div>
        )
      })}
      <Button variant="secondary" onClick={() => onChange([...tasks, blankTask(projectId)])}>Add bar</Button>
    </div>
  )
}

function patchTask(tasks: GanttTask[], id: string, next: Partial<GanttTask>, onChange: (tasks: GanttTask[]) => void) {
  onChange(tasks.map((task) => {
    if (task.id !== id) return task
    const merged = { ...task, ...next }
    return { ...merged, predecessorId: merged.predecessors.find((link) => link.predecessorId)?.predecessorId ?? '' }
  }))
}

function replaceLink(tasks: GanttTask[], task: GanttTask, index: number, link: TaskDependency, onChange: (tasks: GanttTask[]) => void) {
  const predecessors = task.predecessors.map((entry, linkIndex) => (linkIndex === index ? link : entry))
  patchTask(tasks, task.id, { predecessors }, onChange)
}

function blankTask(projectId: string): GanttTask {
  return { id: crypto.randomUUID(), projectId, name: 'New task', start: iso(0), end: iso(5), predecessorId: '', predecessors: [], duration: 5, milestone: false }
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
    id: ids[index] ?? crypto.randomUUID(),
    projectId,
    name,
    start: iso(0),
    end: iso(0),
    predecessorId: index === 0 ? '' : (ids[index - 1] ?? ''),
    predecessors: index === 0 || !ids[index - 1] ? [] : [{ predecessorId: ids[index - 1], type: 'FS' as const, lag: 0 }],
    duration: 5,
    milestone: false,
  }))
}
