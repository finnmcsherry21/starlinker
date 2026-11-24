import { requireFinite } from '@/lib/validate'

export type ScheduleNode = {
  id: string
  name: string
  /** Working days. Must be at least 1. */
  duration: number
  /** Empty when the task has no predecessor. */
  predecessorId: string
}

export type ScheduleTiming = ScheduleNode & {
  es: number
  ef: number
  ls: number
  lf: number
  slack: number
  critical: boolean
}

/**
 * Critical path for a finish-to-start chain. One predecessor per task.
 * A loop throws. Slack is late start minus early start. Critical tasks have zero slack.
 */
export function criticalPath(tasks: ScheduleNode[]): { duration: number; tasks: ScheduleTiming[]; criticalIds: string[] } {
  if (tasks.length === 0) return { duration: 0, tasks: [], criticalIds: [] }
  const byId = new Map<string, ScheduleNode>()
  for (const task of tasks) {
    if (byId.has(task.id)) throw new Error(`Two tasks share the id ${task.id}.`)
    requireFinite(`${task.name || 'Task'} duration`, task.duration, { min: 1 })
    byId.set(task.id, task)
  }
  const order: ScheduleNode[] = []
  const state = new Map<string, 'visiting' | 'done'>()
  const visit = (task: ScheduleNode) => {
    const mark = state.get(task.id)
    if (mark === 'done') return
    if (mark === 'visiting') throw new Error('Schedule has a cycle.')
    state.set(task.id, 'visiting')
    if (task.predecessorId) {
      const pred = byId.get(task.predecessorId)
      if (!pred) throw new Error(`${task.name || 'A task'} points at a missing predecessor.`)
      visit(pred)
    }
    state.set(task.id, 'done')
    order.push(task)
  }
  for (const task of tasks) visit(task)

  const early = new Map<string, { es: number; ef: number }>()
  for (const task of order) {
    const es = task.predecessorId ? (early.get(task.predecessorId)?.ef ?? 0) : 0
    early.set(task.id, { es, ef: es + task.duration })
  }
  const duration = Math.max(...[...early.values()].map((entry) => entry.ef))

  const late = new Map<string, { ls: number; lf: number }>()
  for (const task of [...order].reverse()) {
    const successors = order.filter((entry) => entry.predecessorId === task.id)
    const lf = successors.length === 0 ? duration : Math.min(...successors.map((entry) => late.get(entry.id)?.ls ?? duration))
    late.set(task.id, { lf, ls: lf - task.duration })
  }

  const timed = order.map((task) => {
    const es = early.get(task.id)?.es ?? 0
    const ef = early.get(task.id)?.ef ?? task.duration
    const ls = late.get(task.id)?.ls ?? 0
    const lf = late.get(task.id)?.lf ?? task.duration
    const slack = ls - es
    return { ...task, es, ef, ls, lf, slack, critical: slack === 0 }
  })
  return { duration, tasks: timed, criticalIds: timed.filter((task) => task.critical).map((task) => task.id) }
}
