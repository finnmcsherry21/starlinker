import { Empty, Page } from '@/components/Page'
import { CHECKLISTS, type CheckMark } from '@/data/checklists'
import { checklistProgress } from '@/lib/checklistProgress'
import type { CheckState } from '@/lib/storage'
import { useApp } from '@/state/useApp'

const MARKS: { id: CheckMark; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'pass', label: 'Pass' },
  { id: 'fail', label: 'Fail' },
  { id: 'na', label: 'N/A' },
]

export function ChecksTab() {
  const { activeProjectId, checks, mutate } = useApp()
  if (!activeProjectId) return <Empty>Create a project before a design review.</Empty>
  const mine = checks.filter((entry) => entry.projectId === activeProjectId)
  const setMark = (listId: string, itemId: string, mark: CheckMark) => {
    const existing = mine.find((entry) => entry.listId === listId && entry.itemId === itemId)
    const next: CheckState = existing
      ? { ...existing, mark }
      : { id: crypto.randomUUID(), projectId: activeProjectId, listId, itemId, mark, note: '' }
    mutate((state) => ({
      ...state,
      checks: [...state.checks.filter((entry) => !(entry.projectId === activeProjectId && entry.listId === listId && entry.itemId === itemId)), next],
    }))
  }
  const setNote = (listId: string, itemId: string, note: string) => {
    const existing = mine.find((entry) => entry.listId === listId && entry.itemId === itemId)
    const next: CheckState = existing
      ? { ...existing, note }
      : { id: crypto.randomUUID(), projectId: activeProjectId, listId, itemId, mark: 'open', note }
    mutate((state) => ({
      ...state,
      checks: [...state.checks.filter((entry) => !(entry.projectId === activeProjectId && entry.listId === listId && entry.itemId === itemId)), next],
    }))
  }
  const progress = checklistProgress(CHECKLISTS.flatMap((list) => list.items.map((item) => ({
    mark: mine.find((entry) => entry.listId === list.id && entry.itemId === item.id)?.mark ?? 'open',
  }))))

  return (
    <Page
      kicker="Project"
      title="Design review"
      lede="Four lists for a production tool: safety, structure, motion, and buyoff. Pass, fail, or N/A. A fail stays visible in the report."
    >
      <p className="text-sm text-muted">{progress.closed} of {progress.total} closed as pass or N/A ({progress.percent.toFixed(0)}%).{progress.failed ? ` ${progress.failed} failed.` : ''} Marks stay in this browser.</p>
      {CHECKLISTS.map((list) => (
        <section key={list.id} className="rounded-lg border border-line bg-panel p-4">
          <h2 className="font-semibold">{list.title}</h2>
          <p className="mt-1 text-sm text-muted">{list.intent}</p>
          <p className="mt-1 text-xs text-muted">{checklistProgress(list.items.map((item) => ({ mark: mine.find((entry) => entry.listId === list.id && entry.itemId === item.id)?.mark ?? 'open' }))).closed} of {list.items.length} closed.</p>
          <ul className="mt-3 space-y-3">
            {list.items.map((item) => {
              const state = mine.find((entry) => entry.listId === list.id && entry.itemId === item.id)
              const mark = state?.mark ?? 'open'
              return (
                <li key={item.id}>
                  <p className="text-sm">{item.text}</p>
                  <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label={item.text}>
                    {MARKS.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        aria-pressed={mark === choice.id}
                        className={`rounded-md border px-2 py-1 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 ${mark === choice.id ? 'border-accent bg-accent text-accent-ink' : 'border-line'}`}
                        onClick={() => setMark(list.id, item.id, choice.id)}
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                  <input
                    aria-label={`Note for ${item.text}`}
                    className="mt-1 h-8 w-full rounded-md border border-line bg-bg px-2 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
                    placeholder="Note"
                    value={state?.note ?? ''}
                    onChange={(event) => setNote(list.id, item.id, event.target.value)}
                  />
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Page>
  )
}
