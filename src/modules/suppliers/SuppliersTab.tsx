import { useMemo, useState } from 'react'
import { CheckField, SelectField, TextField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import {
  RUBRIC,
  SPOT_PRICES,
  SUPPLIER_AS_OF,
  SUPPLIER_CATEGORIES,
  SUPPLIERS,
  leadLabel,
  leadRank,
  priceMarks,
  supplierValue,
  type Supplier,
  type SupplierCategory,
} from '@/data/suppliers'
import { useApp } from '@/state/useApp'

type Edit = { quality?: number; price?: number; notes?: string }
type Custom = Supplier & { custom: true }
type Store = { edits: Record<string, Edit>; custom: Custom[] }

const EMPTY: Store = { edits: {}, custom: [] }

function readStore(raw: string | undefined): Store {
  if (!raw) return EMPTY
  try {
    const parsed = JSON.parse(raw) as Store
    return { edits: parsed.edits ?? {}, custom: parsed.custom ?? [] }
  } catch {
    return EMPTY
  }
}

export function SuppliersTab() {
  const { activeProject, drafts, updateDraft, route } = useApp()
  const category = route.name === 'suppliers' ? route.category : undefined
  const projectId = activeProject?.id ?? 'none'
  const store = readStore(drafts[`suppliers:${projectId}`]?.json)
  const [sort, setSort] = useState('value')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [customName, setCustomName] = useState('')
  const [customUrl, setCustomUrl] = useState('https://')
  const [customBest, setCustomBest] = useState('')
  const [customNotes, setCustomNotes] = useState('')
  const initial = SUPPLIER_CATEGORIES.some((entry) => entry.id === category) ? category as SupplierCategory : 'all'
  const [filter, setFilter] = useState<SupplierCategory | 'all'>(initial)

  function write(next: Store) {
    updateDraft(`suppliers:${projectId}`, { json: JSON.stringify(next) })
  }

  const rows = useMemo(() => {
    const catalog = SUPPLIERS.map((supplier) => applyEdit(supplier, store.edits[supplier.id]))
    const custom = store.custom.filter((supplier) => filter === 'all' || supplier.category === filter)
    const base = (filter === 'all' ? catalog : catalog.filter((supplier) => supplier.category === filter)).concat(custom)
    const q = query.trim().toLowerCase()
    const matched = q ? base.filter((supplier) => `${supplier.name} ${supplier.bestFor} ${supplier.notes}`.toLowerCase().includes(q)) : base
    return [...matched].sort((a, b) => compareSuppliers(a, b, sort))
  }, [filter, query, sort, store])

  const compared = rows.filter((supplier) => picked.includes(supplier.id)).slice(0, 3)

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
        <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">This project</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Supplier guide</h1>
        </div>
        <Button className="print:hidden" variant="secondary" onClick={() => window.print()}>Print</Button>
      </div>
      <p className="mt-2 max-w-3xl text-sm text-muted">
          Public catalogs for the parts a machine actually buys. Ratings are editorial guidance as of {SUPPLIER_AS_OF}, not a measured score, and not a statement about which vendors any employer uses. Your overrides stay in this project on this browser.
        </p>
      <details open className="rounded-lg border border-line bg-panel-2/60 px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium">How the ratings are made</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          {RUBRIC.map((line) => <li key={line}>{line}</li>)}
        </ul>
        <ul className="mt-3 space-y-1 text-sm">
          {SPOT_PRICES.map((spot) => (
            <li key={spot.supplierId}>
              <a className="text-accent-2 underline-offset-2 hover:underline" href={spot.url} target="_blank" rel="noreferrer">{spot.part}</a>
              {` · ${spot.price} · read ${spot.date}`}
            </li>
          ))}
        </ul>
      </details>
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField info={fieldNote('suppliers.category')} label="Category" value={filter} onChange={(value) => setFilter(value as SupplierCategory | 'all')}>
          <option value="all">All categories</option>
          {SUPPLIER_CATEGORIES.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </SelectField>
        <SelectField info={fieldNote('suppliers.sort')} label="Sort" value={sort} onChange={setSort}>
          <option value="value">Overall value</option>
          <option value="quality">Quality, high first</option>
          <option value="price">Price, low first</option>
          <option value="lead">Lead time, fastest first</option>
        </SelectField>
        <TextField label="Search this list" info={fieldNote('suppliers.query')} value={query} onChange={setQuery} />
      </div>
      {compared.length ? (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="px-3 py-2 text-left font-medium">Compare</caption>
            <thead>
              <tr className="text-[11px] tracking-wide text-muted uppercase">
                <th className="px-3 py-1 font-medium"> </th>
                {compared.map((supplier) => <th key={supplier.id} className="px-3 py-1 font-medium">{supplier.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {['Quality', 'Price', 'Lead', 'CAD', 'Best for'].map((label) => (
                <tr key={label} className="border-t border-line">
                  <th className="px-3 py-2 text-left font-medium">{label}</th>
                  {compared.map((supplier) => <td key={supplier.id} className="px-3 py-2">{compareCell(supplier, label)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <ul className="space-y-3">
        {rows.map((supplier) => {
          const edit = store.edits[supplier.id]
          return (
            <li key={supplier.id} className="rounded-lg border border-line bg-panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <a className="text-base font-semibold text-accent-2 underline-offset-2 hover:underline" href={supplier.url} target="_blank" rel="noreferrer">{supplier.name}</a>
                  <p className="text-xs text-muted">{categoryLabel(supplier.category)} · {supplier.cad ? 'CAD download' : 'No CAD called out'} · {leadLabel(supplier.lead)}</p>
                </div>
                <CheckField
                  info={fieldNote('suppliers.compare')}
                  label="Compare"
                  checked={picked.includes(supplier.id)}
                  disabled={!picked.includes(supplier.id) && picked.length >= 3}
                  onChange={(on) => setPicked((current) => on ? [...current, supplier.id].slice(0, 3) : current.filter((id) => id !== supplier.id))}
                />
              </div>
              <p className="mt-2 text-sm">{supplier.bestFor}</p>
              <p className="mt-1 text-sm text-muted">{supplier.notes}</p>
              <p className="mt-2 text-sm">Quality {supplier.quality}/5 · Price {supplier.price}/5 ({priceMarks(supplier.price)}) · Value {supplierValue(supplier).toFixed(0)}</p>
              <p className="mt-1 text-xs text-muted">{supplier.rubric}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <TextField label="Your quality, 1 to 5" info={fieldNote('suppliers.quality')} value={edit?.quality?.toString() ?? ''} onChange={(value) => write(patchEdit(store, supplier.id, { quality: parseRating(value) }))} />
                <TextField label="Your price, 1 to 5" info={fieldNote('suppliers.price')} value={edit?.price?.toString() ?? ''} onChange={(value) => write(patchEdit(store, supplier.id, { price: parseRating(value) }))} />
                <TextField label="Your note" info={fieldNote('suppliers.notes')} value={edit?.notes ?? ''} onChange={(value) => write(patchEdit(store, supplier.id, { notes: value }))} />
              </div>
            </li>
          )
        })}
      </ul>
      <form className="space-y-3 rounded-lg border border-line bg-panel p-4" onSubmit={(event) => {
        event.preventDefault()
        if (!customName.trim() || !customUrl.startsWith('https://')) return
        const id = `custom-${crypto.randomUUID()}`
        const added: Custom = {
          id,
          custom: true,
          category: filter === 'all' ? 'fasteners' : filter,
          name: customName.trim(),
          url: customUrl.trim(),
          quality: 3,
          price: 3,
          lead: 'days',
          cad: false,
          bestFor: customBest.trim() || 'Added for this project',
          notes: customNotes.trim() || 'Added on this project. Ratings start at 3 until you override them.',
          rubric: 'Your supplier. The 3 and 3 are a blank starting rating, not a measurement.',
        }
        write({ ...store, custom: [...store.custom, added] })
        setCustomName('')
        setCustomUrl('https://')
        setCustomBest('')
        setCustomNotes('')
      }}>
        <h2 className="text-sm font-semibold">Add a supplier for this project</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Name" info={fieldNote('suppliers.customName')} value={customName} onChange={setCustomName} />
          <TextField label="HTTPS link" info={fieldNote('suppliers.customUrl')} value={customUrl} onChange={setCustomUrl} />
          <TextField label="Best for" info={fieldNote('suppliers.customBest')} value={customBest} onChange={setCustomBest} />
          <TextField label="Note" info={fieldNote('suppliers.customNote')} value={customNotes} onChange={setCustomNotes} />
        </div>
        <Button type="submit">Add supplier</Button>
      </form>
    </section>
  )
}

function applyEdit(supplier: Supplier, edit: Edit | undefined): Supplier {
  if (!edit) return supplier
  return {
    ...supplier,
    quality: clamp(edit.quality, supplier.quality),
    price: clamp(edit.price, supplier.price),
    notes: edit.notes?.trim() ? `${supplier.notes} Your note: ${edit.notes.trim()}` : supplier.notes,
  }
}

function clamp(value: number | undefined, fallback: number): number {
  if (value == null || !Number.isFinite(value)) return fallback
  return Math.min(5, Math.max(1, Math.round(value)))
}

function parseRating(value: string): number | undefined {
  if (!value.trim()) return undefined
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function patchEdit(store: Store, id: string, patch: Edit): Store {
  return { ...store, edits: { ...store.edits, [id]: { ...store.edits[id], ...patch } } }
}

function compareSuppliers(a: Supplier, b: Supplier, sort: string): number {
  if (sort === 'quality') return b.quality - a.quality || a.name.localeCompare(b.name)
  if (sort === 'price') return a.price - b.price || a.name.localeCompare(b.name)
  if (sort === 'lead') return leadRank(a.lead) - leadRank(b.lead) || a.name.localeCompare(b.name)
  return supplierValue(b) - supplierValue(a) || a.name.localeCompare(b.name)
}

function compareCell(supplier: Supplier, label: string): string {
  if (label === 'Quality') return `${supplier.quality}/5`
  if (label === 'Price') return `${supplier.price}/5 ${priceMarks(supplier.price)}`
  if (label === 'Lead') return leadLabel(supplier.lead)
  if (label === 'CAD') return supplier.cad ? 'Yes' : 'No'
  return supplier.bestFor
}

function categoryLabel(id: SupplierCategory): string {
  return SUPPLIER_CATEGORIES.find((entry) => entry.id === id)?.label ?? id
}
