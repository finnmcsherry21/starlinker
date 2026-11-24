import { requireFinite } from '@/lib/validate'

export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF'

export type ScheduleLink = {
  predecessorId: string
  /** Finish-to-start when omitted. */
  type?: DependencyType
  /** Working days. Negative is a lead. */
  lag?: number
}

export type ScheduleNode = {
  id: string
  name: string
  /** Working days. Zero only for a milestone. */
  duration: number
  /** Legacy single finish-to-start link. Ignored when predecessors is non-empty. */
  predecessorId?: string
  predecessors?: ScheduleLink[]
  milestone?: boolean
}

export type ScheduleTiming = ScheduleNode & {
  es: number
  ef: number
  ls: number
  lf: number
  slack: number
  critical: boolean
}

type Edge = { predecessorId: string; successorId: string; type: DependencyType; lag: number }

const TYPES = new Set<DependencyType>(['FS', 'SS', 'FF', 'SF'])

function linksOf(task: ScheduleNode): ScheduleLink[] {
  if (task.predecessors && task.predecessors.length > 0) return task.predecessors
  if (task.predecessorId) return [{ predecessorId: task.predecessorId, type: 'FS', lag: 0 }]
  return []
}

function edge(task: ScheduleNode, link: ScheduleLink): Edge {
  const type = link.type ?? 'FS'
  if (!TYPES.has(type)) throw new Error(`Dependency type ${String(link.type)} is not FS, SS, FF, or SF.`)
  return {
    predecessorId: link.predecessorId,
    successorId: task.id,
    type,
    lag: requireFinite(`${task.name || 'Task'} lag`, link.lag ?? 0),
  }
}

/**
 * Critical path in working days.
 * One task may have several predecessors. Each link is FS, SS, FF, or SF, plus a lag.
 * A milestone has duration 0. A loop throws.
 * Slack is late start minus early start. Critical tasks have zero slack.
 *
 * The textbook check is the SDSMT MET 352 network: A 6, B 2 after A, C 2 after A,
 * D 3 after B, F 2 after C, E 4 after D and F, G 1 after E. Duration 16.
 * Critical path A-B-D-E-G. C and F have one day of slack.
 * Howard, MET 352 CPM Example 1.
 */
export function criticalPath(tasks: ScheduleNode[]): { duration: number; tasks: ScheduleTiming[]; criticalIds: string[] } {
  if (tasks.length === 0) return { duration: 0, tasks: [], criticalIds: [] }
  const byId = new Map<string, ScheduleNode>()
  const edges: Edge[] = []
  for (const task of tasks) {
    if (byId.has(task.id)) throw new Error(`Two tasks share the id ${task.id}.`)
    const duration = requireFinite(`${task.name || 'Task'} duration`, task.duration, { min: 0 })
    if (task.milestone) {
      if (duration !== 0) throw new Error(`${task.name || 'A milestone'} must have a duration of 0.`)
    } else if (duration < 1) {
      throw new Error(`${task.name || 'Task'} duration must be at least 1 working day, or mark it as a milestone.`)
    }
    byId.set(task.id, task)
    for (const link of linksOf(task)) {
      if (!link.predecessorId) continue
      edges.push(edge(task, link))
    }
  }

  const incoming = new Map<string, Edge[]>()
  for (const task of tasks) incoming.set(task.id, [])
  for (const link of edges) {
    if (!byId.has(link.predecessorId)) throw new Error(`${byId.get(link.successorId)?.name || 'A task'} points at a missing predecessor.`)
    incoming.get(link.successorId)?.push(link)
  }

  const order: ScheduleNode[] = []
  const state = new Map<string, 'visiting' | 'done'>()
  const visit = (task: ScheduleNode) => {
    const mark = state.get(task.id)
    if (mark === 'done') return
    if (mark === 'visiting') throw new Error('Schedule has a cycle.')
    state.set(task.id, 'visiting')
    for (const link of incoming.get(task.id) ?? []) {
      const pred = byId.get(link.predecessorId)
      if (!pred) throw new Error(`${task.name || 'A task'} points at a missing predecessor.`)
      visit(pred)
    }
    state.set(task.id, 'done')
    order.push(task)
  }
  for (const task of tasks) visit(task)

  const early = new Map<string, { es: number; ef: number }>()
  for (const task of order) {
    let es = 0
    for (const link of incoming.get(task.id) ?? []) {
      const pred = early.get(link.predecessorId)
      if (!pred) continue
      const bound =
        link.type === 'SS' ? pred.es + link.lag
        : link.type === 'FF' ? pred.ef + link.lag - task.duration
        : link.type === 'SF' ? pred.es + link.lag - task.duration
        : pred.ef + link.lag
      es = Math.max(es, bound)
    }
    early.set(task.id, { es, ef: es + task.duration })
  }
  const duration = Math.max(...[...early.values()].map((entry) => entry.ef))

  const outgoing = new Map<string, Edge[]>()
  for (const task of tasks) outgoing.set(task.id, [])
  for (const link of edges) outgoing.get(link.predecessorId)?.push(link)

  const late = new Map<string, { ls: number; lf: number }>()
  for (const task of [...order].reverse()) {
    const next = outgoing.get(task.id) ?? []
    let lf = duration
    for (const link of next) {
      const succ = late.get(link.successorId)
      if (!succ) continue
      const bound =
        link.type === 'FF' ? succ.lf - link.lag
        : link.type === 'SS' ? succ.ls - link.lag + task.duration
        : link.type === 'SF' ? succ.lf - link.lag + task.duration
        : succ.ls - link.lag
      lf = Math.min(lf, bound)
    }
    late.set(task.id, { lf, ls: lf - task.duration })
  }

  const timed = order.map((task) => {
    const es = early.get(task.id)?.es ?? 0
    const ef = early.get(task.id)?.ef ?? task.duration
    const ls = late.get(task.id)?.ls ?? 0
    const lf = late.get(task.id)?.lf ?? task.duration
    const slack = ls - es
    return { ...task, es, ef, ls, lf, slack, critical: Math.abs(slack) < 1e-9 }
  })
  return { duration, tasks: timed, criticalIds: timed.filter((task) => task.critical).map((task) => task.id) }
}

function utcDay(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!match) throw new Error(`Use a date like 2026-11-27. "${iso}" is not one.`)
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

function isoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

function isWorking(ms: number, holidays: Set<string>): boolean {
  const day = new Date(ms).getUTCDay()
  if (day === 0 || day === 6) return false
  return !holidays.has(isoDay(ms))
}

/**
 * The calendar date of a working-day index. Index 0 is the anchor, or the next
 * working day when the anchor is a weekend or a holiday. Weekends are skipped.
 */
export function dateAtWorkingIndex(anchor: string, index: number, holidays: string[] = []): string {
  const offset = requireFinite('Working day', index, { min: 0 })
  const skip = new Set(holidays)
  let cursor = utcDay(anchor)
  while (!isWorking(cursor, skip)) cursor += 86_400_000
  let left = offset
  while (left > 0) {
    cursor += 86_400_000
    if (isWorking(cursor, skip)) left -= 1
  }
  return isoDay(cursor)
}
