import * as Dialog from '@radix-ui/react-dialog'
import { useEffect, useId, useMemo, useState } from 'react'
import { highlightParts, searchGrouped, type SearchHit } from '@/lib/search'
import { useApp } from '@/state/useApp'

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export function SearchPalette() {
  const { go } = useApp()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const groups = useMemo(() => searchGrouped(query), [query])
  const flat = groups.flatMap((group) => group.hits)
  const current = flat[Math.min(active, Math.max(0, flat.length - 1))]

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if ((event.metaKey || event.ctrlKey) && key === 'k') {
        event.preventDefault()
        setQuery('')
        setActive(0)
        setOpen(true)
        return
      }
      if (key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isTypingTarget(event.target)) {
        event.preventDefault()
        setQuery('')
        setActive(0)
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const choose = (hit: SearchHit) => {
    setOpen(false)
    setQuery('')
    go(hit.route)
  }

  return (
    <>
      <button
        type="button"
        className="flex h-9 min-w-0 items-center gap-2 rounded-md border border-line bg-panel px-2.5 text-sm text-muted hover:border-accent-2 hover:text-ink sm:min-w-40"
        aria-keyshortcuts="Control+K Meta+K /"
        onClick={() => {
          setQuery('')
          setActive(0)
          setOpen(true)
        }}
      >
        <span className="truncate">Search</span>
        <kbd className="hidden text-[10px] tracking-wide lg:inline">Ctrl K</kbd>
      </button>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/55" />
          <Dialog.Content
            className="fixed top-[10dvh] left-1/2 z-50 flex max-h-[min(80dvh,640px)] w-[min(100%-1.5rem,36rem)] -translate-x-1/2 flex-col overflow-hidden rounded-lg border border-line bg-panel text-ink shadow-[var(--shadow)]"
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            <Dialog.Title className="sr-only">Search</Dialog.Title>
            <Dialog.Description className="sr-only">Calculators, equations, materials, and project pages.</Dialog.Description>
            <div className="border-b border-line p-3">
              <input
                autoFocus
                value={query}
                placeholder="Calculators, equations, symbols, materials"
                aria-label="Search"
                aria-controls={listId}
                aria-activedescendant={current ? `${listId}-${active}` : undefined}
                className="h-10 w-full rounded-md border border-line bg-bg px-3 text-sm outline-none focus-visible:border-accent-2"
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActive(0)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault()
                    setActive((index) => (flat.length === 0 ? 0 : (index + 1) % flat.length))
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault()
                    setActive((index) => (flat.length === 0 ? 0 : (index - 1 + flat.length) % flat.length))
                  } else if (event.key === 'Enter' && current) {
                    event.preventDefault()
                    choose(current)
                  }
                }}
              />
              <p className="mt-2 text-xs text-muted">Enter opens the result. Escape closes. A typo still finds the name.</p>
            </div>
            <div id={listId} role="listbox" aria-label="Search results" className="overflow-y-auto p-2">
              {query.trim() && flat.length === 0 ? <p className="px-2 py-3 text-sm text-muted">Nothing matches. Try a symbol, a synonym, or a shorter word.</p> : null}
              {!query.trim() ? <p className="px-2 py-3 text-sm text-muted">Try preload, sigma, buckling, interference, or L10.</p> : null}
              {groups.map((group) => (
                <section key={group.group} className="mb-2">
                  <h2 className="px-2 py-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{group.group}</h2>
                  <ul>
                    {group.hits.map((hit) => {
                      const index = flat.indexOf(hit)
                      const selected = index === Math.min(active, flat.length - 1)
                      return (
                        <li key={`${hit.group}-${hit.id}`}>
                          <button
                            id={`${listId}-${index}`}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            className={`w-full rounded-md px-2 py-2 text-left ${selected ? 'bg-accent/15' : 'hover:bg-panel-2'}`}
                            onMouseEnter={() => setActive(index)}
                            onClick={() => choose(hit)}
                          >
                            <span className="block text-sm font-medium"><Highlight text={hit.title} query={query} /></span>
                            <span className="mt-0.5 block text-xs text-muted"><Highlight text={hit.description} query={query} /></span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}

export function Highlight({ text, query }: { text: string; query: string }) {
  const parts = highlightParts(text, query)
  return (
    <>
      {parts.map((part, index) =>
        part.hit ? (
          <mark key={index} className="rounded bg-accent/30 px-0.5 text-ink">{part.text}</mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  )
}
