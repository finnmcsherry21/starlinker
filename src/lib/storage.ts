import type { CheckMark } from '@/data/checklists'
import type { CustomFastener, CustomMaterial } from '@/lib/customLibrary'
import type { JointPreset } from '@/lib/joint/presets'
import type { CalculatorId } from '@/data/catalog'

export type Project = {
  id: string
  name: string
  notes: string
  author: string
  revision: string
  createdAt: string
  updatedAt: string
  /** YYYY-MM-DD, one per line. These weekdays are not working days. */
  holidays: string
  /** First working day of the schedule. Empty uses the earliest task start. */
  scheduleStart: string
}

export type BomLine = {
  id: string
  projectId: string
  description: string
  partNumber: string
  vendor: string
  qty: number
  unitCost: number
  massEachKg: number
  material: string
  process: string
  source: 'make' | 'buy'
  /** Empty when the line is top-level. Otherwise the parent line id. Child qty is per one parent. */
  parentId: string
}

export type StackStudy = {
  id: string
  projectId: string
  name: string
  unit: string
  governing: 'worst' | 'rss'
  assumedCpk: number
  cpkStudyId: string
  fmeaId: string
  rows: { id: string; name: string; nominal: string; tolerance: string; plus?: string; minus?: string; direction: '1' | '-1' }[]
}

export type CpkStudy = {
  id: string
  projectId: string
  name: string
  usl: string
  lsl: string
  target: string
  csv: string
  stackId: string
  minimumCpk: number
  /** Absent means the target is used when it is filled in. */
  evaluateTarget?: boolean
}

export type FaiRow = {
  id: string
  projectId: string
  characteristic: string
  spec: string
  actual: string
  gauge: string
  result: 'open' | 'pass' | 'fail'
}

export type FmeaRow = {
  id: string
  projectId: string
  item: string
  failureMode: string
  effect: string
  severity: number
  cause: string
  occurrence: number
  controls: string
  detection: number
  action: string
  owner: string
  status: 'open' | 'doing' | 'closed'
  stackId: string
  cpkStudyId: string
  controlPlan: string
}

export type RiskItem = {
  id: string
  projectId: string
  title: string
  detail: string
  impact: 'low' | 'medium' | 'high'
  status: 'open' | 'watching' | 'closed'
  owner: string
}

export type TodoItem = {
  id: string
  projectId: string
  title: string
  group: string
  done: boolean
  revisit: boolean
}

export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF'

export type TaskDependency = {
  predecessorId: string
  type: DependencyType
  /** Working days. Negative is a lead. */
  lag: number
}

export type GanttTask = {
  id: string
  projectId: string
  name: string
  start: string
  end: string
  /** First predecessor, kept so older saves still load. */
  predecessorId: string
  predecessors: TaskDependency[]
  /** Working days. Zero when the task is a milestone. */
  duration: number
  milestone: boolean
}

export type CheckState = {
  id: string
  projectId: string
  listId: string
  itemId: string
  mark: CheckMark
  note: string
}

export type TaktRecord = {
  projectId: string
  availableMinutes: string
  demand: string
  plannedMinutes: string
  runMinutes: string
  idealSeconds: string
  measuredSeconds: string
  totalCount: string
  goodCount: string
}

export type SavedCalc = {
  id: string
  projectId: string
  calculatorId: string
  title: string
  inputs: Record<string, string>
  summary: string
  createdAt: string
  updatedAt: string
}

export type Persisted = {
  version: 2
  theme: 'dark' | 'light'
  activeMaterialId: string
  activeProjectId: string | null
  projects: Project[]
  calcs: SavedCalc[]
  bom: BomLine[]
  stacks: StackStudy[]
  cpk: CpkStudy[]
  fai: FaiRow[]
  fmea: FmeaRow[]
  risks: RiskItem[]
  todos: TodoItem[]
  gantt: GanttTask[]
  checks: CheckState[]
  takt: TaktRecord[]
  drafts: Record<string, Record<string, string>>
  lastHash: string
  /** Deep link to open after a project is selected. */
  pendingHash: string | null
  /** Named bolted-joint setups. They travel with the notebook JSON and the zip. */
  jointPresets: JointPreset[]
  customFasteners: CustomFastener[]
  customMaterials: CustomMaterial[]
}

export const STORAGE_KEY = 'bench.v2'
const LEGACY_KEY = 'bench.v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stringRecord(value: unknown): Record<string, string> | null {
  if (!isRecord(value)) return null
  const next: Record<string, string> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== 'string' || entry.length > 400) return null
    next[key] = entry
  }
  return next
}

function asProject(value: unknown): Project | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || typeof value.name !== 'string') return null
  return {
    id: value.id,
    name: value.name.slice(0, 120),
    notes: typeof value.notes === 'string' ? value.notes.slice(0, 4000) : '',
    author: typeof value.author === 'string' ? value.author.slice(0, 80) : '',
    revision: typeof value.revision === 'string' ? value.revision.slice(0, 20) : '',
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
    holidays: typeof value.holidays === 'string' ? value.holidays.slice(0, 2000) : '',
    scheduleStart: typeof value.scheduleStart === 'string' ? value.scheduleStart.slice(0, 10) : '',
  }
}

function asCalc(value: unknown): SavedCalc | null {
  if (!isRecord(value)) return null
  const inputs = stringRecord(value.inputs)
  if (!inputs || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  if (typeof value.calculatorId !== 'string' || typeof value.title !== 'string') return null
  return {
    id: value.id,
    projectId: value.projectId,
    calculatorId: value.calculatorId,
    title: value.title.slice(0, 160),
    inputs,
    summary: typeof value.summary === 'string' ? value.summary.slice(0, 500) : '',
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  }
}

export function createProject(name: string): Project {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    name,
    notes: '',
    author: '',
    revision: 'A',
    createdAt: now,
    updatedAt: now,
    holidays: '',
    scheduleStart: '',
  }
}

export function defaultPersisted(): Persisted {
  return {
    version: 2,
    theme: 'dark',
    activeMaterialId: 'al-6061-t6',
    activeProjectId: null,
    projects: [],
    calcs: [],
    bom: [],
    stacks: [],
    cpk: [],
    fai: [],
    fmea: [],
    risks: [],
    todos: [],
    gantt: [],
    checks: [],
    takt: [],
    drafts: {},
    lastHash: '#/projects',
    pendingHash: null,
    jointPresets: [],
    customFasteners: [],
    customMaterials: [],
  }
}

export function sanitizePersisted(value: unknown): Persisted | null {
  if (!isRecord(value)) return null
  const fallback = defaultPersisted()
  const projects = Array.isArray(value.projects)
    ? value.projects.map(asProject).filter((project): project is Project => project !== null)
    : []
  const calcs = Array.isArray(value.calcs)
    ? value.calcs.map(asCalc).filter((calc): calc is SavedCalc => calc !== null)
    : []
  const projectIds = new Set(projects.map((project) => project.id))
  const drafts: Record<string, Record<string, string>> = {}
  if (isRecord(value.drafts)) {
    for (const [key, entry] of Object.entries(value.drafts)) {
      const record = stringRecord(entry)
      if (record) drafts[key] = record
    }
  }
  const activeProjectId =
    typeof value.activeProjectId === 'string' && projectIds.has(value.activeProjectId)
      ? value.activeProjectId
      : (projects[0]?.id ?? null)
  const kept = projects
  return adoptOrphans({
    version: 2,
    theme: value.theme === 'light' ? 'light' : 'dark',
    activeMaterialId: typeof value.activeMaterialId === 'string' ? value.activeMaterialId : fallback.activeMaterialId,
    activeProjectId: activeProjectId && projectIds.has(activeProjectId) ? activeProjectId : (kept[0]?.id ?? null),
    projects: kept,
    calcs,
    bom: readList(value.bom, asBom),
    stacks: readList(value.stacks, asStack),
    cpk: readList(value.cpk, asCpk),
    fai: readList(value.fai, asFai),
    fmea: readList(value.fmea, asFmea),
    risks: readList(value.risks, asRisk),
    todos: readList(value.todos, asTodo),
    gantt: readList(value.gantt, asGantt),
    checks: readList(value.checks, asCheck),
    takt: readList(value.takt, asTakt),
    drafts,
    lastHash: typeof value.lastHash === 'string' ? value.lastHash : '#/projects',
    pendingHash: typeof value.pendingHash === 'string' ? value.pendingHash : null,
    jointPresets: readList(value.jointPresets, asJointPreset),
    customFasteners: readList(value.customFasteners, asCustomFastener),
    customMaterials: readList(value.customMaterials, asCustomMaterial),
  })
}

const ROW_KEYS = ['calcs', 'bom', 'stacks', 'cpk', 'fai', 'fmea', 'risks', 'todos', 'gantt', 'checks', 'takt'] as const

/** Attach rows that have no project to “My first machine”, without dropping them. */
export function adoptOrphans(state: Persisted): Persisted {
  const ids = new Set(state.projects.map((project) => project.id))
  const lists = ROW_KEYS.map((key) => state[key] as { projectId: string }[])
  const orphan = lists.some((rows) => rows.some((row) => !ids.has(row.projectId)))
  if (!orphan && state.projects.length > 0) return state
  if (!orphan) return state
  const created = state.projects.length === 0
  const home = created ? createProject('My first machine') : state.projects[0]
  if (!home) return state
  const projects = created ? [home] : state.projects
  const known = new Set(projects.map((project) => project.id))
  const move = <T extends { projectId: string }>(rows: T[]) => rows.map((row) => (known.has(row.projectId) ? row : { ...row, projectId: home.id }))
  return {
    ...state,
    projects,
    activeProjectId: state.activeProjectId && known.has(state.activeProjectId) ? state.activeProjectId : null,
    calcs: move(state.calcs),
    bom: move(state.bom),
    stacks: move(state.stacks),
    cpk: move(state.cpk),
    fai: move(state.fai),
    fmea: move(state.fmea),
    risks: move(state.risks),
    todos: move(state.todos),
    gantt: move(state.gantt),
    checks: move(state.checks),
    takt: move(state.takt),
  }
}

/** One project, for a per-project backup. Shared drafts and the custom library stay with it. */
export function exportProject(state: Persisted, projectId: string): ExportBundle {
  const keep = <T extends { projectId: string }>(rows: T[]) => rows.filter((row) => row.projectId === projectId)
  return toExport({
    ...state,
    projects: state.projects.filter((project) => project.id === projectId),
    activeProjectId: projectId,
    calcs: keep(state.calcs),
    bom: keep(state.bom),
    stacks: keep(state.stacks),
    cpk: keep(state.cpk),
    fai: keep(state.fai),
    fmea: keep(state.fmea),
    risks: keep(state.risks),
    todos: keep(state.todos),
    gantt: keep(state.gantt),
    checks: keep(state.checks),
    takt: keep(state.takt),
  })
}

function textRow(value: unknown, keys: string[]): Record<string, string> | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') return null
  const next: Record<string, string> = { id: value.id.slice(0, 80), name: value.name.slice(0, 80) }
  for (const key of keys) next[key] = text(value[key], 80)
  return next
}

function asCustomFastener(value: unknown): CustomFastener | null {
  const row = textRow(value, ['nominal', 'pitch', 'tensileArea', 'proof', 'yield', 'ultimate'])
  return row as CustomFastener | null
}

function asCustomMaterial(value: unknown): CustomMaterial | null {
  const row = textRow(value, ['modulus', 'expansion', 'yield', 'ultimate', 'density'])
  return row as CustomMaterial | null
}

function asJointPreset(value: unknown): JointPreset | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') return null
  const inputs = isRecord(value.inputs) ? value.inputs : null
  if (!inputs) return null
  const next: Record<string, string> = {}
  for (const [key, entry] of Object.entries(inputs)) {
    if (typeof entry === 'string') next[key] = entry.slice(0, 4000)
  }
  return {
    id: value.id.slice(0, 80),
    name: value.name.slice(0, 80),
    inputs: next,
    summary: typeof value.summary === 'string' ? value.summary.slice(0, 2000) : '',
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  }
}

function readList<T>(value: unknown, parse: (entry: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return []
  return value.map(parse).filter((entry): entry is T => entry !== null)
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asBom(value: unknown): BomLine | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  return {
    id: value.id,
    projectId: value.projectId,
    description: text(value.description, 200),
    partNumber: text(value.partNumber, 80),
    vendor: text(value.vendor, 80),
    qty: num(value.qty),
    unitCost: num(value.unitCost),
    massEachKg: num(value.massEachKg),
    material: text(value.material, 80),
    process: text(value.process, 80),
    source: value.source === 'make' ? 'make' : 'buy',
    parentId: text(value.parentId, 80),
  }
}

function asStack(value: unknown): StackStudy | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  const rows = Array.isArray(value.rows)
    ? value.rows.flatMap((row) => {
        if (!isRecord(row) || typeof row.id !== 'string') return []
        return [{
          id: row.id,
          name: text(row.name, 120),
          nominal: text(row.nominal, 40),
          tolerance: text(row.tolerance, 40),
          plus: text(row.plus, 40),
          minus: text(row.minus, 40),
          direction: row.direction === '-1' ? '-1' as const : '1' as const,
        }]
      })
    : []
  return {
    id: value.id,
    projectId: value.projectId,
    name: text(value.name, 120) || 'Stack',
    unit: text(value.unit, 16) || 'mm',
    governing: value.governing === 'rss' ? 'rss' : 'worst',
    assumedCpk: typeof value.assumedCpk === 'number' && Number.isFinite(value.assumedCpk) ? value.assumedCpk : 1.33,
    cpkStudyId: text(value.cpkStudyId, 80),
    fmeaId: text(value.fmeaId, 80),
    rows,
  }
}

function asCpk(value: unknown): CpkStudy | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  return {
    id: value.id,
    projectId: value.projectId,
    name: text(value.name, 120) || 'Capability',
    usl: text(value.usl, 40),
    lsl: text(value.lsl, 40),
    target: text(value.target, 40),
    csv: text(value.csv, 20000),
    stackId: text(value.stackId, 80),
    minimumCpk: typeof value.minimumCpk === 'number' && Number.isFinite(value.minimumCpk) ? value.minimumCpk : 1.33,
    evaluateTarget: value.evaluateTarget === false ? false : undefined,
  }
}

function asFai(value: unknown): FaiRow | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  const result = value.result === 'pass' || value.result === 'fail' ? value.result : 'open'
  return {
    id: value.id,
    projectId: value.projectId,
    characteristic: text(value.characteristic, 160),
    spec: text(value.spec, 80),
    actual: text(value.actual, 80),
    gauge: text(value.gauge, 80),
    result,
  }
}

function asFmea(value: unknown): FmeaRow | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  const status = value.status === 'doing' || value.status === 'closed' ? value.status : 'open'
  return {
    id: value.id,
    projectId: value.projectId,
    item: text(value.item, 120),
    failureMode: text(value.failureMode, 200),
    effect: text(value.effect, 200),
    severity: clampScore(value.severity),
    cause: text(value.cause, 200),
    occurrence: clampScore(value.occurrence),
    controls: text(value.controls, 200),
    detection: clampScore(value.detection),
    action: text(value.action, 200),
    owner: text(value.owner, 80),
    status,
    stackId: text(value.stackId, 80),
    cpkStudyId: text(value.cpkStudyId, 80),
    controlPlan: text(value.controlPlan, 200),
  }
}

function asRisk(value: unknown): RiskItem | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  return {
    id: value.id,
    projectId: value.projectId,
    title: text(value.title, 160),
    detail: text(value.detail, 500),
    impact: value.impact === 'low' || value.impact === 'high' ? value.impact : 'medium',
    status: value.status === 'watching' || value.status === 'closed' ? value.status : 'open',
    owner: text(value.owner, 80),
  }
}

function asTodo(value: unknown): TodoItem | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  return {
    id: value.id,
    projectId: value.projectId,
    title: text(value.title, 200),
    group: text(value.group, 40) || 'General',
    done: value.done === true,
    revisit: value.revisit === true,
  }
}

function asDependency(value: unknown): TaskDependency | null {
  if (!isRecord(value) || typeof value.predecessorId !== 'string' || !value.predecessorId) return null
  const type = value.type === 'SS' || value.type === 'FF' || value.type === 'SF' ? value.type : 'FS'
  const lag = typeof value.lag === 'number' && Number.isFinite(value.lag) ? value.lag : 0
  return { predecessorId: value.predecessorId.slice(0, 80), type, lag }
}

function asGantt(value: unknown): GanttTask | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  const start = text(value.start, 10)
  const end = text(value.end, 10)
  const listed = Array.isArray(value.predecessors) ? value.predecessors.map(asDependency).filter((link): link is TaskDependency => link !== null) : []
  const predecessorId = text(value.predecessorId, 80)
  const predecessors = listed.length > 0 ? listed : predecessorId ? [{ predecessorId, type: 'FS' as const, lag: 0 }] : []
  const milestone = value.milestone === true
  let duration = typeof value.duration === 'number' && Number.isFinite(value.duration) ? value.duration : Number.NaN
  if (!Number.isFinite(duration)) {
    const span = /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end)
      ? Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000)
      : 1
    duration = milestone ? 0 : Math.max(1, span)
  }
  if (milestone) duration = 0
  else duration = Math.max(1, duration)
  return {
    id: value.id,
    projectId: value.projectId,
    name: text(value.name, 120),
    start,
    end,
    predecessorId: predecessors[0]?.predecessorId ?? '',
    predecessors,
    duration,
    milestone,
  }
}

function asCheck(value: unknown): CheckState | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.projectId !== 'string') return null
  const mark = value.mark === 'pass' || value.mark === 'fail' || value.mark === 'na' ? value.mark : 'open'
  return {
    id: value.id,
    projectId: value.projectId,
    listId: text(value.listId, 40),
    itemId: text(value.itemId, 40),
    mark,
    note: text(value.note, 300),
  }
}

function asTakt(value: unknown): TaktRecord | null {
  if (!isRecord(value) || typeof value.projectId !== 'string') return null
  return {
    projectId: value.projectId,
    availableMinutes: text(value.availableMinutes, 40),
    demand: text(value.demand, 40),
    plannedMinutes: text(value.plannedMinutes, 40),
    runMinutes: text(value.runMinutes, 40),
    idealSeconds: text(value.idealSeconds, 40),
    measuredSeconds: text(value.measuredSeconds, 40),
    totalCount: text(value.totalCount, 40),
    goodCount: text(value.goodCount, 40),
  }
}

function clampScore(value: unknown): number {
  const score = num(value, 1)
  return Math.min(10, Math.max(1, Math.round(score)))
}

export function loadPersisted(): Persisted {
  try {
    const current = localStorage.getItem(STORAGE_KEY)
    if (current) return sanitizePersisted(JSON.parse(current)) ?? defaultPersisted()
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) return sanitizePersisted(JSON.parse(legacy)) ?? defaultPersisted()
    return defaultPersisted()
  } catch {
    return defaultPersisted()
  }
}

export function savePersisted(state: Persisted) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export type ExportBundle = Persisted & {
  app: 'bench'
  exportedAt: string
}

export function toExport(state: Persisted): ExportBundle {
  return { app: 'bench', exportedAt: new Date().toISOString(), ...state }
}

export function mergePersisted(current: Persisted, incoming: Persisted): Persisted {
  const idMap = new Map<string, string>()
  const projects = [...current.projects]
  for (const project of incoming.projects) {
    const clash = projects.some((entry) => entry.id === project.id)
    const id = clash ? crypto.randomUUID() : project.id
    idMap.set(project.id, id)
    projects.push({ ...project, id })
  }
  const linked = linkedBundle(incoming.stacks, incoming.cpk, incoming.fmea, incoming.fai, idMap)
  return {
    ...current,
    projects,
    calcs: [...current.calcs, ...retarget(incoming.calcs, idMap)],
    bom: [...current.bom, ...retarget(incoming.bom, idMap)],
    stacks: [...current.stacks, ...linked.stacks],
    cpk: [...current.cpk, ...linked.cpk],
    fai: [...current.fai, ...linked.fai],
    fmea: [...current.fmea, ...linked.fmea],
    risks: [...current.risks, ...retarget(incoming.risks, idMap)],
    todos: [...current.todos, ...retarget(incoming.todos, idMap)],
    gantt: [...current.gantt, ...retarget(incoming.gantt, idMap)],
    checks: [...current.checks, ...retarget(incoming.checks, idMap)],
    takt: [...current.takt, ...retargetTakt(incoming.takt, idMap)],
    jointPresets: [...current.jointPresets, ...(incoming.jointPresets ?? []).filter((preset) => !current.jointPresets.some((entry) => entry.id === preset.id))],
    customFasteners: [...current.customFasteners, ...(incoming.customFasteners ?? []).filter((row) => !current.customFasteners.some((entry) => entry.id === row.id))],
    customMaterials: [...current.customMaterials, ...(incoming.customMaterials ?? []).filter((row) => !current.customMaterials.some((entry) => entry.id === row.id))],
  }
}

function retarget<T extends { id: string; projectId: string }>(rows: T[], idMap: Map<string, string>): T[] {
  return rows.flatMap((row) => {
    const projectId = idMap.get(row.projectId)
    if (!projectId) return []
    return [{ ...row, id: crypto.randomUUID(), projectId }]
  })
}

function remember<T extends { id: string; projectId: string }>(rows: T[], projectMap: Map<string, string>) {
  const idMap = new Map<string, string>()
  const next = rows.flatMap((row) => {
    const projectId = projectMap.get(row.projectId)
    if (!projectId) return []
    const id = crypto.randomUUID()
    idMap.set(row.id, id)
    return [{ ...row, id, projectId }]
  })
  return { rows: next, idMap }
}

function look(map: Map<string, string>, id: string) {
  return id ? (map.get(id) ?? '') : ''
}

function linkedBundle(stacks: StackStudy[], cpk: CpkStudy[], fmea: FmeaRow[], fai: FaiRow[], projectMap: Map<string, string>) {
  const stackPack = remember(stacks, projectMap)
  const cpkPack = remember(cpk, projectMap)
  const fmeaPack = remember(fmea, projectMap)
  const faiPack = remember(fai, projectMap)
  return {
    stacks: stackPack.rows.map((row) => ({
      ...row,
      rows: row.rows.map((item) => ({ ...item, id: crypto.randomUUID() })),
      cpkStudyId: look(cpkPack.idMap, row.cpkStudyId),
      fmeaId: look(fmeaPack.idMap, row.fmeaId),
    })),
    cpk: cpkPack.rows.map((row) => ({ ...row, stackId: look(stackPack.idMap, row.stackId) })),
    fmea: fmeaPack.rows.map((row) => ({
      ...row,
      stackId: look(stackPack.idMap, row.stackId),
      cpkStudyId: look(cpkPack.idMap, row.cpkStudyId),
    })),
    fai: faiPack.rows,
  }
}

function retargetTakt(rows: TaktRecord[], idMap: Map<string, string>): TaktRecord[] {
  return rows.flatMap((row) => {
    const projectId = idMap.get(row.projectId)
    if (!projectId) return []
    return [{ ...row, projectId }]
  })
}

export function forgetProject(state: Persisted, id: string): Persisted {
  const projects = state.projects.filter((project) => project.id !== id)
  const drop = <T extends { projectId: string }>(rows: T[]) => rows.filter((row) => row.projectId !== id)
  return {
    ...state,
    projects,
    calcs: drop(state.calcs),
    bom: drop(state.bom),
    stacks: drop(state.stacks),
    cpk: drop(state.cpk),
    fai: drop(state.fai),
    fmea: drop(state.fmea),
    risks: drop(state.risks),
    todos: drop(state.todos),
    gantt: drop(state.gantt),
    checks: drop(state.checks),
    takt: drop(state.takt),
    activeProjectId: state.activeProjectId === id ? (projects[0]?.id ?? null) : state.activeProjectId,
  }
}

export function cloneProject(state: Persisted, sourceId: string, name: string): Persisted {
  const source = state.projects.find((project) => project.id === sourceId)
  if (!source) return state
  const project = createProject(name.trim() || `${source.name} copy`)
  project.author = source.author
  project.revision = source.revision
  project.notes = source.notes
  project.holidays = source.holidays
  project.scheduleStart = source.scheduleStart
  const idMap = new Map([[sourceId, project.id]])
  const linked = linkedBundle(
    state.stacks.filter((row) => row.projectId === sourceId),
    state.cpk.filter((row) => row.projectId === sourceId),
    state.fmea.filter((row) => row.projectId === sourceId),
    state.fai.filter((row) => row.projectId === sourceId),
    idMap,
  )
  return {
    ...state,
    projects: [...state.projects, project],
    activeProjectId: project.id,
    calcs: [...state.calcs, ...retarget(state.calcs.filter((row) => row.projectId === sourceId), idMap)],
    bom: [...state.bom, ...retarget(state.bom.filter((row) => row.projectId === sourceId), idMap)],
    stacks: [...state.stacks, ...linked.stacks],
    cpk: [...state.cpk, ...linked.cpk],
    fai: [...state.fai, ...linked.fai],
    fmea: [...state.fmea, ...linked.fmea],
    risks: [...state.risks, ...retarget(state.risks.filter((row) => row.projectId === sourceId), idMap)],
    todos: [...state.todos, ...retarget(state.todos.filter((row) => row.projectId === sourceId), idMap)],
    gantt: [...state.gantt, ...retarget(state.gantt.filter((row) => row.projectId === sourceId), idMap)],
    checks: [...state.checks, ...retarget(state.checks.filter((row) => row.projectId === sourceId), idMap)],
    takt: [...state.takt, ...retargetTakt(state.takt.filter((row) => row.projectId === sourceId), idMap)],
  }
}

export function projectSnapshot(state: Persisted, projectId: string): Persisted {
  const project = state.projects.find((entry) => entry.id === projectId)
  const empty = defaultPersisted()
  if (!project) return empty
  const only = <T extends { projectId: string }>(rows: T[]) => rows.filter((row) => row.projectId === projectId)
  return {
    ...empty,
    projects: [project],
    activeProjectId: projectId,
    calcs: only(state.calcs),
    bom: only(state.bom),
    stacks: only(state.stacks),
    cpk: only(state.cpk),
    fai: only(state.fai),
    fmea: only(state.fmea),
    risks: only(state.risks),
    todos: only(state.todos),
    gantt: only(state.gantt),
    checks: only(state.checks),
    takt: only(state.takt),
    drafts: {},
  }
}

export function newSavedCalc(input: {
  projectId: string
  calculatorId: CalculatorId | string
  title: string
  inputs: Record<string, string>
  summary: string
}): SavedCalc {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    projectId: input.projectId,
    calculatorId: input.calculatorId,
    title: input.title,
    inputs: input.inputs,
    summary: input.summary,
    createdAt: now,
    updatedAt: now,
  }
}
