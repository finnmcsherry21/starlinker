import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react'
import { InfoTip } from '@/components/InfoTip'
import { fieldNote } from '@/data/fieldNotes'
import {
  BookOpen,
  Calculator,
  BadgeCheck,
  ClipboardCheck,
  Download,
  FolderOpen,
  Gauge,
  Layers,
  Library,
  ListChecks,
  Store,
  PanelTop,
  Menu,
  Moon,
  Ruler,
  Sun,
  Table,
  TriangleAlert,
  Upload,
} from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { SearchPalette } from '@/components/SearchPalette'
import { Button, Modal } from '@/components/ui'
import { materialById } from '@/data/materials'
import { href, type Route } from '@/lib/router'
import { CalculatorsTab } from '@/modules/calculators/CalculatorsTab'
import { useApp } from '@/state/useApp'

const page = (load: () => Promise<Record<string, ComponentType>>, name: string) => lazy(() => load().then((module) => ({ default: module[name] })))

const EquationsTab = page(() => import('@/modules/equations/EquationsTab'), 'EquationsTab')
const MaterialsTab = page(() => import('@/modules/materials/MaterialsTab'), 'MaterialsTab')
const UnitsTab = page(() => import('@/modules/units/UnitsTab'), 'UnitsTab')
const ProjectsTab = page(() => import('@/modules/projects/ProjectsTab'), 'ProjectsTab')
const BomTab = page(() => import('@/modules/bom/BomTab'), 'BomTab')
const StackTab = page(() => import('@/modules/stack/StackTab'), 'StackTab')
const CpkTab = page(() => import('@/modules/quality/CpkTab'), 'CpkTab')
const FaiTab = page(() => import('@/modules/quality/FaiTab'), 'FaiTab')
const ProcessTab = page(() => import('@/modules/process/ProcessTab'), 'ProcessTab')
const FmeaTab = page(() => import('@/modules/fmea/FmeaTab'), 'FmeaTab')
const TrackerTab = page(() => import('@/modules/tracker/TrackerTab'), 'TrackerTab')
const TaktTab = page(() => import('@/modules/takt/TaktTab'), 'TaktTab')
const ChecksTab = page(() => import('@/modules/checks/ChecksTab'), 'ChecksTab')
const ReportTab = page(() => import('@/modules/report/ReportTab'), 'ReportTab')
const LibraryTab = page(() => import('@/modules/library/LibraryTab'), 'LibraryTab')
const SuppliersTab = page(() => import('@/modules/suppliers/SuppliersTab'), 'SuppliersTab')

const GROUPS: Array<{ label: string; items: Array<{ route: Route; label: string; icon: typeof Calculator }> }> = [
  {
    label: 'Study',
    items: [
      { route: { name: 'calculators', calc: null, params: {} }, label: 'Calculators', icon: Calculator },
      { route: { name: 'calculators', calc: 'sheet', params: {} }, label: 'Sheet metal', icon: PanelTop },
      { route: { name: 'equations' }, label: 'Equations', icon: BookOpen },
      { route: { name: 'materials' }, label: 'Materials', icon: Layers },
      { route: { name: 'units' }, label: 'Units', icon: Ruler },
      { route: { name: 'process' }, label: 'Process', icon: Gauge },
    ],
  },
  {
    label: 'This project',
    items: [
      { route: { name: 'suppliers' }, label: 'Suppliers', icon: Store },
      { route: { name: 'bom' }, label: 'BOM', icon: Table },
      { route: { name: 'stack' }, label: 'Stack-up', icon: Ruler },
      { route: { name: 'cpk' }, label: 'Cpk', icon: Gauge },
      { route: { name: 'fmea' }, label: 'PFMEA', icon: TriangleAlert },
      { route: { name: 'fai' }, label: 'Buyoff', icon: BadgeCheck },
      { route: { name: 'tracker' }, label: 'Tracker', icon: ListChecks },
      { route: { name: 'takt' }, label: 'Takt / OEE', icon: Gauge },
      { route: { name: 'checks' }, label: 'Design review', icon: ClipboardCheck },
      { route: { name: 'report' }, label: 'Report', icon: BookOpen },
    ],
  },
  {
    label: 'Library',
    items: [
      { route: { name: 'library' }, label: 'Work library', icon: Library },
      { route: { name: 'projects' }, label: 'Projects', icon: FolderOpen },
    ],
  },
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
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-panel print:hidden md:flex">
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
          <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:m-2 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">
            Skip to content
          </a>
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur print:hidden md:px-8">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation" onClick={() => setMenu(true)}>
                <Menu size={18} />
              </Button>
              <div className="md:hidden">
                <Brand compact />
              </div>
              <div className="hidden items-center gap-2 md:flex">
                <p className="text-sm text-ink">{app.activeProject ? app.activeProject.name : 'No project'}</p>
                <Button variant="secondary" size="sm" onClick={() => app.go({ name: 'projects' })}>Switch project</Button>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {app.activeProject ? <SearchPalette /> : null}
              <Button variant="ghost" size="icon" aria-label="Export zip backup" onClick={() => { void app.exportBackup() }}>
                <Download size={16} />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Import backup" onClick={() => { setImportError(null); setImporter(true) }}>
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
          <main id="content" className="flex-1 px-4 py-5 print:bg-white print:px-0 print:py-0 md:px-8 md:py-6">
            <ErrorBoundary key={href(app.route)}>
              <Suspense fallback={<p className="text-sm text-muted">Loading.</p>}>
              {app.route.name === 'equations' ? <EquationsTab /> : null}
              {app.route.name === 'materials' ? <MaterialsTab /> : null}
              {app.route.name === 'units' ? <UnitsTab /> : null}
              {app.route.name === 'projects' ? <ProjectsTab /> : null}
              {app.route.name === 'bom' ? <BomTab /> : null}
              {app.route.name === 'stack' ? <StackTab /> : null}
              {app.route.name === 'cpk' ? <CpkTab /> : null}
              {app.route.name === 'fai' ? <FaiTab /> : null}
              {app.route.name === 'process' ? <ProcessTab /> : null}
              {app.route.name === 'fmea' ? <FmeaTab /> : null}
              {app.route.name === 'tracker' ? <TrackerTab /> : null}
              {app.route.name === 'takt' ? <TaktTab /> : null}
              {app.route.name === 'checks' ? <ChecksTab /> : null}
              {app.route.name === 'report' ? <ReportTab /> : null}
              {app.route.name === 'library' ? <LibraryTab /> : null}
              {app.route.name === 'suppliers' ? <SuppliersTab /> : null}
              {app.route.name === 'calculators' ? <CalculatorsTab /> : null}
              </Suspense>
            </ErrorBoundary>
            <p className="mt-10 max-w-3xl text-xs leading-relaxed text-muted">
              Typical published properties and textbook formulas. Not a released-design allowable. Verify against the current datasheet, the standard that owns the joint, or the mill cert. No company data.
            </p>
          </main>
        </div>
      </div>
      <Modal open={menu} onOpenChange={setMenu} title="Bench" description="Calculators, the project record, and the work library.">
        <NavList onNavigate={() => setMenu(false)} />
      </Modal>
      <Modal open={importer} onOpenChange={setImporter} title="Import a backup" description="A JSON notebook or a zip of the notebook plus the work library. Merge adds projects. Replace overwrites this browser.">
        <div className="flex items-center gap-2 text-sm">
          <InfoTip {...fieldNote('import.mode')} />
          <label className="flex items-center gap-2">
            <input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
            Merge
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
            Replace
          </label>
        </div>
        <div className="mt-3 flex items-center gap-2">
        <InfoTip {...fieldNote('import.file')} />
        <input
          className="block w-full text-sm"
          aria-label="Backup file"
          type="file"
          accept="application/json,.json,.zip,application/zip"
          onChange={async (event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            const error = await app.importFile(file, mode)
            if (error) setImportError(error)
            else setImporter(false)
          }}
        />
        </div>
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
  const { route, go, activeProjectId } = useApp()
  return (
    <div className="space-y-4">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-2 pb-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.label}>
                <NavButton
                  active={isActive(route, item.route)}
                  icon={item.icon}
                  disabled={!activeProjectId && item.route.name !== 'projects'}
                  onClick={() => { go(item.route); onNavigate() }}
                >
                  {item.label}
                </NavButton>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function NavButton({
  active,
  onClick,
  children,
  icon: Icon,
  disabled = false,
}: {
  active: boolean
  onClick: () => void
  children: string
  icon?: typeof Calculator
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? 'Select a project first' : undefined}
      aria-current={active ? 'page' : undefined}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 disabled:cursor-not-allowed disabled:opacity-40 ${active ? 'bg-accent/15 font-medium text-ink' : 'text-muted hover:bg-panel-2 hover:text-ink'}`}
    >
      {Icon ? <Icon size={15} /> : <span className="h-1.5 w-1.5 rounded-full bg-line" />}
      {children}
    </button>
  )
}

function isActive(route: Route, target: Route): boolean {
  if (route.name !== target.name) return false
  if (target.name === 'calculators' && route.name === 'calculators' && target.calc) return route.calc === target.calc
  return true
}
