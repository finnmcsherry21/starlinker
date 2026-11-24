import { useEffect, useState } from 'react'
import {
  BookOpen,
  Calculator,
  Download,
  FolderOpen,
  Layers,
  Menu,
  Moon,
  Ruler,
  Sun,
  Upload,
} from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button, Modal } from '@/components/ui'
import { ROADMAP } from '@/data/catalog'
import { materialById } from '@/data/materials'
import { CalculatorsTab } from '@/modules/calculators/CalculatorsTab'
import { EquationsTab } from '@/modules/equations/EquationsTab'
import { LaterTab } from '@/modules/later/LaterTab'
import { MaterialsTab } from '@/modules/materials/MaterialsTab'
import { ProjectsTab } from '@/modules/projects/ProjectsTab'
import { UnitsTab } from '@/modules/units/UnitsTab'
import { href, type Route } from '@/lib/router'
import { useApp } from '@/state/useApp'

const PRIMARY: Array<{ route: Route; label: string; icon: typeof Calculator }> = [
  { route: { name: 'calculators', calc: null, params: {} }, label: 'Calculators', icon: Calculator },
  { route: { name: 'equations' }, label: 'Equations', icon: BookOpen },
  { route: { name: 'materials' }, label: 'Materials', icon: Layers },
  { route: { name: 'units' }, label: 'Units', icon: Ruler },
  { route: { name: 'projects' }, label: 'Projects', icon: FolderOpen },
]

export function AppShell() {
  const app = useApp()
  const [menu, setMenu] = useState(false)
  const [importer, setImporter] = useState(false)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [importError, setImportError] = useState<string | null>(null)
  const material = materialById(app.materialId)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [app.route])

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <div className="mx-auto flex min-h-dvh max-w-[1440px]">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-panel md:flex">
          <Brand />
          <nav className="flex-1 overflow-y-auto px-3 py-2">
            <NavList onNavigate={() => undefined} />
          </nav>
          <p className="border-t border-line px-4 py-3 text-xs text-muted">
            Bench material
            <span className="mt-1 block font-medium text-ink">{material ? `${material.name}` : '6061-T6'}</span>
          </p>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur md:px-8">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation" onClick={() => setMenu(true)}>
                <Menu size={18} />
              </Button>
              <div className="md:hidden">
                <Brand compact />
              </div>
              <p className="hidden text-sm text-muted md:block">
                {app.activeProject ? app.activeProject.name : 'No project'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" aria-label="Export notebook" onClick={app.exportJson}>
                <Download size={16} />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Import notebook" onClick={() => { setImportError(null); setImporter(true) }}>
                <Upload size={16} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={app.theme === 'dark' ? 'Switch to light' : 'Switch to dark'}
                onClick={() => app.setTheme(app.theme === 'dark' ? 'light' : 'dark')}
              >
                {app.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </Button>
            </div>
          </header>
          <main className="flex-1 px-4 py-5 md:px-8 md:py-6">
            <ErrorBoundary key={href(app.route)}>
              {app.route.name === 'equations' ? <EquationsTab /> : null}
              {app.route.name === 'materials' ? <MaterialsTab /> : null}
              {app.route.name === 'units' ? <UnitsTab /> : null}
              {app.route.name === 'projects' ? <ProjectsTab /> : null}
              {app.route.name === 'later' ? <LaterTab id={app.route.id} /> : null}
              {app.route.name === 'calculators' ? <CalculatorsTab /> : null}
            </ErrorBoundary>
            <p className="mt-10 max-w-3xl text-xs leading-relaxed text-muted">
              Typical published properties and textbook formulas. Not a released-design allowable. Verify against the current datasheet, the standard that owns the joint, or the mill cert. No company data.
            </p>
          </main>
        </div>
      </div>
      <Modal open={menu} onOpenChange={setMenu} title="Bench" description="Calculators and the modules planned after them.">
        <NavList onNavigate={() => setMenu(false)} />
      </Modal>
      <Modal open={importer} onOpenChange={setImporter} title="Import a notebook" description="Merge adds projects. Replace overwrites projects and saved calculations on this browser.">
        <div className="flex gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
            Merge
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
            Replace
          </label>
        </div>
        <input
          className="mt-3 block w-full text-sm"
          type="file"
          accept="application/json"
          onChange={async (event) => {
            const file = event.target.files?.[0]
            if (!file) return
            const error = app.importJson(await file.text(), mode)
            if (error) setImportError(error)
            else setImporter(false)
          }}
        />
        {importError ? <p className="mt-2 text-sm text-fail">{importError}</p> : null}
      </Modal>
    </div>
  )
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? '' : 'px-4 py-4'}>
      <div className="flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-md bg-ink text-accent" aria-hidden>
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M3 13V3h2.2v8.2H13V13H3z" />
          </svg>
        </span>
        <span>
          <span className="block text-sm font-semibold tracking-wide">Bench</span>
          {compact ? null : <span className="block text-xs text-muted">Production equipment</span>}
        </span>
      </div>
    </div>
  )
}

function NavList({ onNavigate }: { onNavigate: () => void }) {
  const { route, go } = useApp()
  return (
    <div className="space-y-4">
      <div>
        <p className="px-2 pb-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Now</p>
        <ul className="space-y-0.5">
          {PRIMARY.map((item) => (
            <li key={item.label}>
              <NavButton active={isActive(route, item.route)} icon={item.icon} onClick={() => { go(item.route); onNavigate() }}>
                {item.label}
              </NavButton>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="px-2 pb-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Later</p>
        <ul className="space-y-0.5">
          {ROADMAP.map((item) => (
            <li key={item.id}>
              <NavButton
                active={route.name === 'later' && route.id === item.id}
                onClick={() => { go({ name: 'later', id: item.id }); onNavigate() }}
              >
                {item.title}
              </NavButton>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function NavButton({
  active,
  onClick,
  children,
  icon: Icon,
}: {
  active: boolean
  onClick: () => void
  children: string
  icon?: typeof Calculator
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${active ? 'bg-accent/15 font-medium text-ink' : 'text-muted hover:bg-panel-2 hover:text-ink'}`}
    >
      {Icon ? <Icon size={15} /> : <span className="h-1.5 w-1.5 rounded-full bg-line" />}
      {children}
    </button>
  )
}

function isActive(route: Route, target: Route): boolean {
  if (route.name !== target.name) return false
  if (route.name === 'calculators' && target.name === 'calculators') return true
  if (route.name === 'later' && target.name === 'later') return route.id === target.id
  return true
}
