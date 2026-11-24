import type { CalculatorId } from '@/data/catalog'

export type Project = {
  id: string
  name: string
  notes: string
  createdAt: string
  updatedAt: string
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
  version: 1
  theme: 'dark' | 'light'
  activeMaterialId: string
  activeProjectId: string | null
  projects: Project[]
  calcs: SavedCalc[]
  drafts: Record<string, Record<string, string>>
  lastHash: string
}

export const STORAGE_KEY = 'bench.v1'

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
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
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
    createdAt: now,
    updatedAt: now,
  }
}

export function defaultPersisted(): Persisted {
  const project = createProject('Bench notebook')
  return {
    version: 1,
    theme: 'dark',
    activeMaterialId: 'al-6061-t6',
    activeProjectId: project.id,
    projects: [project],
    calcs: [],
    drafts: {},
    lastHash: '#/calculators',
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
  return {
    version: 1,
    theme: value.theme === 'light' ? 'light' : 'dark',
    activeMaterialId: typeof value.activeMaterialId === 'string' ? value.activeMaterialId : fallback.activeMaterialId,
    activeProjectId,
    projects: projects.length > 0 ? projects : fallback.projects,
    calcs: calcs.filter((calc) => projectIds.has(calc.projectId) || projects.length === 0),
    drafts,
    lastHash: typeof value.lastHash === 'string' ? value.lastHash : '#/calculators',
  }
}

export function loadPersisted(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultPersisted()
    return sanitizePersisted(JSON.parse(raw)) ?? defaultPersisted()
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
  const calcs = [...current.calcs]
  for (const calc of incoming.calcs) {
    const projectId = idMap.get(calc.projectId)
    if (!projectId) continue
    calcs.push({ ...calc, id: crypto.randomUUID(), projectId })
  }
  return { ...current, projects, calcs }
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
