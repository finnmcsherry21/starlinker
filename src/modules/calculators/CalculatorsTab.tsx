import { Suspense } from 'react'
import { CALCULATORS } from '@/data/catalog'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { CALCULATOR_VIEWS } from '@/modules/calculators/registry'
import { useApp } from '@/state/useApp'

export function CalculatorsTab() {
  const { route, go } = useApp()
  if (route.name !== 'calculators') return null
  const known = CALCULATORS.find((entry) => entry.id === route.calc)
  const View = known ? CALCULATOR_VIEWS[known.id] : null
  const chips = CALCULATORS.filter((entry) => !entry.hidden || entry.id === known?.id)

  return (
    <div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        <NavChip active={!known} onClick={() => go({ name: 'calculators', calc: null, params: {} })}>
          All
        </NavChip>
        {chips.map((entry) => (
          <NavChip
            key={entry.id}
            active={entry.id === known?.id}
            onClick={() => go({ name: 'calculators', calc: entry.id, params: {} })}
          >
            {entry.title}
          </NavChip>
        ))}
      </div>
      <ErrorBoundary key={known?.id ?? 'home'}>
        <Suspense fallback={<p className="text-sm text-muted">Loading this calculator.</p>}>
          {View ? <View /> : <CalculatorHome />}
        </Suspense>
      </ErrorBoundary>
    </div>
  )
}

function CalculatorHome() {
  const { go } = useApp()
  const groups = [...new Set(CALCULATORS.filter((entry) => !entry.hidden).map((entry) => entry.group))]
  return (
    <section>
      <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">Shop checks</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Calculators</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Unit-aware checks for the parts that decide whether a station is stiff, strong, and fast enough. Each one shows the formula, the assumptions, and a safety factor.
      </p>
      <div className="mt-6 space-y-6">
        {groups.map((group) => (
          <div key={group}>
            <h2 className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">{group}</h2>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {CALCULATORS.filter((entry) => entry.group === group && !entry.hidden).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => go({ name: 'calculators', calc: entry.id, params: {} })}
                  className="rounded-lg border border-line bg-panel p-4 text-left hover:border-accent"
                >
                  <span className="block font-medium">{entry.title}</span>
                  <span className="mt-1 block text-sm text-muted">{entry.summary}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function NavChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3 py-1 text-sm ${active ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-panel text-ink'}`}
    >
      {children}
    </button>
  )
}
