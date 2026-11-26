import { useEffect, useMemo, useState } from 'react'
import { Formula } from '@/components/Formula'
import { Highlight } from '@/components/SearchPalette'
import { TextField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import { describeVariable, EQUATIONS, TOPICS, type Equation } from '@/data/equations'
import { calculatorMeta } from '@/data/catalog'
import { searchBench } from '@/lib/search'
import { useApp } from '@/state/useApp'

export function EquationsTab() {
  const { go, route } = useApp()
  const focusId = route.name === 'equations' ? route.equationId : undefined
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(focusId ?? EQUATIONS[0]?.id ?? null)
  const matches = useMemo(() => {
    const pool = topic ? EQUATIONS.filter((equation) => equation.topic === topic) : EQUATIONS
    const needle = query.trim()
    if (!needle) return pool
    const order = new Map(searchBench(needle).filter((hit) => hit.group === 'Equations').map((hit, index) => [hit.id, index]))
    return pool.filter((equation) => order.has(equation.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
  }, [query, topic])

  useEffect(() => {
    if (!focusId || !EQUATIONS.some((equation) => equation.id === focusId)) return
    setOpenId(focusId)
    setTopic(null)
    const frame = requestAnimationFrame(() => {
      document.getElementById(`equation-${focusId}`)?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [focusId])

  return (
    <section>
      <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">Reference</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Equations</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        The relations behind the calculators. Search a symbol or a failure mode, then open the tool that evaluates it with units.
      </p>
      <div className="mt-4">
        <TextField label="Search" info={fieldNote('equations.search')} value={query} onChange={setQuery} placeholder="Name, symbol, or keyword. A typo still matches." />
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        <TopicButton active={topic == null} onClick={() => setTopic(null)}>All</TopicButton>
        {TOPICS.map((entry) => (
          <TopicButton key={entry} active={topic === entry} onClick={() => setTopic(entry)}>
            {entry}
          </TopicButton>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        {matches.length === 1 ? '1 equation' : `${matches.length} equations`}
      </p>
      <div className="mt-3 space-y-2">
        {matches.map((equation) => (
          <article id={`equation-${equation.id}`} key={equation.id} className={`scroll-mt-24 rounded-lg border bg-panel ${focusId === equation.id ? 'border-accent ring-2 ring-accent' : 'border-line'}`}>
            <button
              type="button"
              className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left"
              onClick={() => setOpenId((current) => (current === equation.id ? null : equation.id))}
              aria-expanded={openId === equation.id}
            >
              <span>
                <span className="block text-[11px] tracking-wide text-muted uppercase">{equation.topic}</span>
                <span className="mt-0.5 block font-medium"><Highlight text={equation.title} query={query} /></span>
              </span>
              <span className="num text-xs text-muted">{openId === equation.id ? 'Hide' : 'Open'}</span>
            </button>
            {openId === equation.id ? <EquationBody equation={equation} onOpen={() => openEquation(equation, go)} /> : null}
          </article>
        ))}
        {matches.length === 0 ? <p className="text-sm text-muted">Nothing matches that search.</p> : null}
      </div>
    </section>
  )
}

function EquationBody({ equation, onOpen }: { equation: Equation; onOpen: () => void }) {
  const target = equation.rich ? calculatorMeta(equation.rich.id) : null
  return (
    <div className="border-t border-line px-4 py-3">
      <Formula tex={equation.latex} />
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
            <th className="py-1 pr-3 font-medium">Symbol</th>
            <th className="py-1 pr-3 font-medium">Name</th>
            <th className="py-1 pr-3 font-medium">Meaning</th>
            <th className="py-1 font-medium">SI units</th>
          </tr>
        </thead>
        <tbody>
          {equation.variables.map((variable) => {
            const described = describeVariable(variable)
            return (
              <tr key={`${described.symbol}-${described.name}`} className="border-t border-line">
                <td className="num py-1.5 pr-3">{described.symbol}</td>
                <td className="py-1.5 pr-3">{described.name}</td>
                <td className="py-1.5 pr-3">{described.meaning}</td>
                <td className="py-1.5 text-muted">{described.unit}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
        {equation.assumptions.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="mt-3">
        <Button onClick={onOpen}>{target && !equation.generic ? `Open ${target.title}` : 'Open in calculator'}</Button>
      </div>
    </div>
  )
}

function TopicButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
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

function openEquation(equation: Equation, go: ReturnType<typeof useApp>['go']) {
  if (equation.rich && !equation.generic) {
    go({ name: 'calculators', calc: equation.rich.id, params: equation.rich.params ?? {} })
    return
  }
  go({ name: 'calculators', calc: 'equation', params: { id: equation.id } })
}
