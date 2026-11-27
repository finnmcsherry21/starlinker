import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CalculatorId } from '@/data/catalog'
import { materialById } from '@/data/materials'
import {
  cloneProject,
  createProject,
  exportProject,
  forgetProject,
  loadPersisted,
  newSavedCalc,
  savePersisted,
  toExport,
  type Persisted,
  type Project,
  type SavedCalc,
} from '@/lib/storage'
import { gatedRoute, href, parseHash, type Route } from '@/lib/router'

export type Prefill = {
  calcId: string
  inputs: Record<string, string>
  nonce: number
}

type AppContextValue = {
  theme: Persisted['theme']
  setTheme: (theme: Persisted['theme']) => void
  materialId: string
  setMaterialId: (id: string) => void
  projects: Project[]
  calcs: SavedCalc[]
  activeProjectId: string | null
  activeProject: Project | null
  setActiveProjectId: (id: string) => void
  createNamedProject: (name: string) => void
  updateProject: (id: string, patch: { name?: string; notes?: string; author?: string; revision?: string }) => void
  deleteProject: (id: string) => void
  saveCalc: (input: { calculatorId: string; title: string; inputs: Record<string, string>; summary: string }) => void
  deleteCalc: (id: string) => void
  openCalc: (calc: SavedCalc) => void
  prefillCalc: (calcId: CalculatorId, inputs: Record<string, string>) => void
  bom: Persisted['bom']
  stacks: Persisted['stacks']
  cpk: Persisted['cpk']
  fai: Persisted['fai']
  fmea: Persisted['fmea']
  risks: Persisted['risks']
  todos: Persisted['todos']
  gantt: Persisted['gantt']
  checks: Persisted['checks']
  takt: Persisted['takt']
  jointPresets: Persisted['jointPresets']
  customFasteners: Persisted['customFasteners']
  customMaterials: Persisted['customMaterials']
  mutate: (recipe: (current: Persisted) => Persisted) => void
  cloneFrom: (sourceId: string, name: string) => void
  drafts: Record<string, Record<string, string>>
  updateDraft: (id: string, values: Record<string, string>) => void
  prefill: Prefill | null
  route: Route
  go: (route: Route) => void
  exportJson: () => void
  exportProjectJson: () => void
  exportBackup: () => Promise<void>
  importFile: (file: File, mode: 'merge' | 'replace') => Promise<string | null>
}

function downloadJson(payload: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export const AppContext = createContext<AppContextValue | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(() => loadPersisted())
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))
  const [prefill, setPrefill] = useState<Prefill | null>(null)

  useEffect(() => {
    savePersisted(state)
    document.documentElement.classList.toggle('dark', state.theme === 'dark')
  }, [state])

  useEffect(() => {
    const onHash = () => {
      const next = parseHash(window.location.hash)
      setRoute(next)
      const hash = window.location.hash || href(next)
      setState((current) => (current.lastHash === hash ? current : { ...current, lastHash: hash }))
    }
    window.addEventListener('hashchange', onHash)
    if (!window.location.hash) {
      window.location.replace('#/projects')
    }
    return () => window.removeEventListener('hashchange', onHash)
    // The stored hash is only needed for the first paint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const go = useCallback((next: Route) => {
    const hash = href(next)
    if (window.location.hash === hash) setRoute(next)
    else window.location.hash = hash
  }, [])

  useEffect(() => {
    const decision = gatedRoute(route, Boolean(state.activeProjectId))
    if (!decision.blocked) return
    const pending = window.location.hash || href(route)
    setState((current) => (current.pendingHash === pending ? current : { ...current, pendingHash: pending }))
    go({ name: 'projects' })
  }, [go, route, state.activeProjectId])

  const updateDraft = useCallback((id: string, values: Record<string, string>) => {
    setState((current) => ({ ...current, drafts: { ...current.drafts, [id]: values } }))
  }, [])

  const prefillCalc = useCallback((calcId: CalculatorId, inputs: Record<string, string>) => {
    const next = { calcId, inputs, nonce: Date.now() }
    setPrefill(next)
    go({ name: 'calculators', calc: calcId, params: {} })
  }, [go])

  const mutate = useCallback((recipe: (current: Persisted) => Persisted) => {
    setState((current) => recipe(current))
  }, [])

  const value = useMemo<AppContextValue>(() => {
    const activeProject = state.projects.find((project) => project.id === state.activeProjectId) ?? null
    return {
      theme: state.theme,
      setTheme: (theme) => setState((current) => ({ ...current, theme })),
      materialId: materialById(state.activeMaterialId) ? state.activeMaterialId : 'al-6061-t6',
      setMaterialId: (id) => setState((current) => ({ ...current, activeMaterialId: id })),
      projects: state.projects,
      calcs: state.calcs,
      activeProjectId: state.activeProjectId,
      activeProject,
      setActiveProjectId: (id) => {
        setState((current) => {
          const pending = current.pendingHash
          if (pending && pending !== '#/projects') queueMicrotask(() => { window.location.hash = pending })
          return { ...current, activeProjectId: id, pendingHash: null }
        })
      },
      createNamedProject: (name) => {
        const project = createProject(name.trim() || 'Untitled project')
        setState((current) => {
          const pending = current.pendingHash
          if (pending && pending !== '#/projects') queueMicrotask(() => { window.location.hash = pending })
          return {
            ...current,
            projects: [...current.projects, project],
            activeProjectId: project.id,
            pendingHash: null,
          }
        })
      },
      updateProject: (id, patch) => {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === id
              ? {
                  ...project,
                  ...patch,
                  name: patch.name?.slice(0, 120) ?? project.name,
                  notes: patch.notes?.slice(0, 4000) ?? project.notes,
                  author: patch.author?.slice(0, 80) ?? project.author,
                  revision: patch.revision?.slice(0, 20) ?? project.revision,
                  updatedAt: new Date().toISOString(),
                }
              : project,
          ),
        }))
      },
      deleteProject: (id) => setState((current) => forgetProject(current, id)),
      saveCalc: (input) => {
        setState((current) => {
          const projectId = current.activeProjectId ?? current.projects[0]?.id
          if (!projectId) return current
          const saved = newSavedCalc({ ...input, projectId })
          return {
            ...current,
            calcs: [saved, ...current.calcs],
            projects: current.projects.map((project) =>
              project.id === projectId ? { ...project, updatedAt: saved.updatedAt } : project,
            ),
          }
        })
      },
      deleteCalc: (id) => setState((current) => ({ ...current, calcs: current.calcs.filter((calc) => calc.id !== id) })),
      openCalc: (calc) => {
        setPrefill({ calcId: calc.calculatorId, inputs: calc.inputs, nonce: Date.now() })
        go({ name: 'calculators', calc: calc.calculatorId as CalculatorId, params: {} })
      },
      prefillCalc,
      drafts: state.drafts,
      updateDraft,
      bom: state.bom,
      stacks: state.stacks,
      cpk: state.cpk,
      fai: state.fai,
      fmea: state.fmea,
      risks: state.risks,
      todos: state.todos,
      gantt: state.gantt,
      checks: state.checks,
      takt: state.takt,
      jointPresets: state.jointPresets,
      customFasteners: state.customFasteners,
      customMaterials: state.customMaterials,
      mutate,
      cloneFrom: (sourceId, name) => setState((current) => cloneProject(current, sourceId, name)),
      prefill,
      route,
      go,
      exportJson: () => downloadJson(toExport(state), 'bench-notebook.json'),
      exportProjectJson: () => {
        if (!state.activeProjectId) return
        downloadJson(exportProject(state, state.activeProjectId), 'bench-project.json')
      },
      exportBackup: async () => {
        const { listFiles, listRecords } = await import('@/lib/libraryDb')
        const { buildBackupZip, downloadBlob } = await import('@/lib/backup')
        const blob = await buildBackupZip(state, await listRecords(), await listFiles())
        downloadBlob('bench-backup.zip', blob)
      },
      importFile: async (file, mode) => {
        try {
          const { restoreBackup } = await import('@/lib/backup')
          const next = await restoreBackup(file, mode, state)
          setState(next)
          return null
        } catch (error) {
          return error instanceof Error ? error.message : 'Could not read that backup.'
        }
      },
    }
  }, [go, mutate, prefill, prefillCalc, route, state, updateDraft])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
