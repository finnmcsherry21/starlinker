import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CalculatorId } from '@/data/catalog'
import { materialById } from '@/data/materials'
import {
  createProject,
  loadPersisted,
  mergePersisted,
  newSavedCalc,
  sanitizePersisted,
  savePersisted,
  toExport,
  type Persisted,
  type Project,
  type SavedCalc,
} from '@/lib/storage'
import { href, parseHash, type Route } from '@/lib/router'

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
  updateProject: (id: string, patch: { name?: string; notes?: string }) => void
  deleteProject: (id: string) => void
  saveCalc: (input: { calculatorId: string; title: string; inputs: Record<string, string>; summary: string }) => void
  deleteCalc: (id: string) => void
  openCalc: (calc: SavedCalc) => void
  drafts: Record<string, Record<string, string>>
  updateDraft: (id: string, values: Record<string, string>) => void
  prefill: Prefill | null
  route: Route
  go: (route: Route) => void
  exportJson: () => void
  importJson: (raw: string, mode: 'merge' | 'replace') => string | null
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
      const initial = state.lastHash || '#/calculators'
      window.location.replace(initial)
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

  const updateDraft = useCallback((id: string, values: Record<string, string>) => {
    setState((current) => ({ ...current, drafts: { ...current.drafts, [id]: values } }))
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
      setActiveProjectId: (id) => setState((current) => ({ ...current, activeProjectId: id })),
      createNamedProject: (name) => {
        const project = createProject(name.trim() || 'Untitled project')
        setState((current) => ({
          ...current,
          projects: [...current.projects, project],
          activeProjectId: project.id,
        }))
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
                  updatedAt: new Date().toISOString(),
                }
              : project,
          ),
        }))
      },
      deleteProject: (id) => {
        setState((current) => {
          if (current.projects.length <= 1) return current
          const projects = current.projects.filter((project) => project.id !== id)
          return {
            ...current,
            projects,
            calcs: current.calcs.filter((calc) => calc.projectId !== id),
            activeProjectId: current.activeProjectId === id ? projects[0].id : current.activeProjectId,
          }
        })
      },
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
      drafts: state.drafts,
      updateDraft,
      prefill,
      route,
      go,
      exportJson: () => {
        const blob = new Blob([JSON.stringify(toExport(state), null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = 'bench-notebook.json'
        link.click()
        URL.revokeObjectURL(url)
      },
      importJson: (raw, mode) => {
        try {
          const parsed = sanitizePersisted(JSON.parse(raw))
          if (!parsed) return 'That file is not a Bench notebook.'
          setState((current) => (mode === 'replace' ? { ...parsed, drafts: current.drafts } : mergePersisted(current, parsed)))
          return null
        } catch {
          return 'Could not read that JSON file.'
        }
      },
    }
  }, [go, prefill, route, state, updateDraft])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
