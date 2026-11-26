import { useEffect, useMemo, useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Callout } from '@/components/Readout'
import { InfoTip } from '@/components/InfoTip'
import { CellSelect, TextField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import { downloadBlob } from '@/lib/backup'
import {
  addLibraryFile,
  deleteFile,
  deleteRecord,
  listFiles,
  listRecords,
  saveRecord,
  type LibraryKind,
  type LibraryRecord,
  type StoredFile,
} from '@/lib/libraryDb'
import { projectSnapshot } from '@/lib/storage'
import { useApp } from '@/state/useApp'

export function LibraryTab() {
  const app = useApp()
  const [records, setRecords] = useState<LibraryRecord[]>([])
  const [files, setFiles] = useState<StoredFile[]>([])
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<'all' | LibraryKind>('all')
  const [tag, setTag] = useState('all')
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  const refresh = async () => {
    setRecords(await listRecords())
    setFiles(await listFiles())
  }
  useEffect(() => {
    refresh().catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'The library database did not open.'))
  }, [])

  const tags = [...new Set(records.flatMap((record) => record.tags))].sort()
  const visible = useMemo(() => records.filter((record) => {
    if (kind !== 'all' && record.kind !== kind) return false
    if (tag !== 'all' && !record.tags.includes(tag)) return false
    const hay = `${record.title} ${record.summary} ${record.lessons} ${record.tags.join(' ')}`.toLowerCase()
    return hay.includes(query.trim().toLowerCase())
  }), [kind, query, records, tag])
  const current = records.find((record) => record.id === selected) ?? null

  const create = async (nextKind: LibraryKind) => {
    const now = new Date().toISOString()
    const record: LibraryRecord = {
      id: crypto.randomUUID(),
      title: nextKind === 'template' ? `${app.activeProject?.name ?? 'Project'} template` : 'Untitled note',
      kind: nextKind,
      tags: [],
      lessons: '',
      summary: '',
      createdAt: now,
      updatedAt: now,
      snapshot: nextKind === 'template' && app.activeProjectId ? projectSnapshot(snapshotState(app), app.activeProjectId) : null,
    }
    await saveRecord(record)
    setSelected(record.id)
    await refresh()
  }

  return (
    <Page
      kicker="Library"
      title="Work library"
      lede="Past machines, notes, and files stay in this browser. Save the current project as a template, then start the next one from it. Export a zip if you want the files on disk."
      actions={
        <>
          <Button variant="secondary" onClick={() => create('note').catch((caught: unknown) => setError(String(caught)))}>New note</Button>
          <Button variant="secondary" onClick={() => create('machine').catch((caught: unknown) => setError(String(caught)))}>New machine</Button>
          <Button onClick={() => create('template').catch((caught: unknown) => setError(String(caught)))}>Save project as template</Button>
        </>
      }
    >
      {error ? <Callout tone="warn">{error}</Callout> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="Search" info={fieldNote('library.search')} placeholder="Search title, tag, lesson" value={query} onChange={setQuery} />
        <CellSelect info={fieldNote('library.kind')} label="Kind" value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
          <option value="all">All kinds</option>
          <option value="machine">Machines</option>
          <option value="note">Notes</option>
          <option value="template">Templates</option>
        </CellSelect>
        <CellSelect info={fieldNote('library.tag')} label="Tag" value={tag} onChange={(event) => setTag(event.target.value)}>
          <option value="all">All tags</option>
          {tags.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
        </CellSelect>
      </div>
      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <ul className="space-y-2">
          {visible.length === 0 ? <Empty>Nothing in the library matches.</Empty> : visible.map((record) => (
            <li key={record.id}>
              <button type="button" onClick={() => setSelected(record.id)} className={`w-full rounded-md border px-3 py-2 text-left ${record.id === current?.id ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}>
                <span className="block font-medium">{record.title}</span>
                <span className="text-xs text-muted">{record.kind} · {record.tags.join(', ') || 'no tags'}</span>
              </button>
            </li>
          ))}
        </ul>
        {current ? (
          <RecordEditor
            key={current.id}
            record={current}
            files={files.filter((file) => file.recordId === current.id)}
            onChange={async (next) => { await saveRecord(next); await refresh() }}
            onDelete={async () => { await deleteRecord(current.id); setSelected(null); await refresh() }}
            onUpload={async (file) => { await addLibraryFile(current.id, file); await refresh() }}
            onDropFile={async (id) => { await deleteFile(id); await refresh() }}
            onStart={() => {
              if (!current.snapshot || typeof current.snapshot !== 'object') {
                setError('This record has no project snapshot. Save a template from a project first.')
                return
              }
              app.importFile(new File([JSON.stringify(current.snapshot)], 'snapshot.json', { type: 'application/json' }), 'merge')
                .then((message) => {
                  if (message) setError(message)
                  else app.go({ name: 'projects' })
                })
                .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'Could not start from that record.'))
            }}
          />
        ) : <Empty>Select a record, or save the current project as a template.</Empty>}
      </div>
    </Page>
  )
}

function RecordEditor({
  record,
  files,
  onChange,
  onDelete,
  onUpload,
  onDropFile,
  onStart,
}: {
  record: LibraryRecord
  files: StoredFile[]
  onChange: (record: LibraryRecord) => Promise<void>
  onDelete: () => Promise<void>
  onUpload: (file: File) => Promise<void>
  onDropFile: (id: string) => Promise<void>
  onStart: () => void
}) {
  const [localError, setLocalError] = useState<string | null>(null)
  const [tagText, setTagText] = useState(record.tags.join(', '))
  const patch = (next: Partial<LibraryRecord>) => onChange({ ...record, ...next, updatedAt: new Date().toISOString() })
  return (
    <div className="space-y-3 rounded-lg border border-line bg-panel p-4">
      <TextField label="Title" info={fieldNote('library.title')} value={record.title} onChange={(value) => patch({ title: value })} />
      <div className="grid gap-2 sm:grid-cols-2">
        <CellSelect info={fieldNote('library.recordKind')} label="Kind" value={record.kind} onChange={(event) => patch({ kind: event.target.value as LibraryKind })}>
          <option value="note">Note</option>
          <option value="machine">Machine</option>
          <option value="template">Template</option>
        </CellSelect>
        <TextField
          label="Tags"
          info={fieldNote('library.tags')}
          placeholder="tags, comma separated"
          value={tagText}
          onChange={setTagText}
          onBlur={() => patch({ tags: tagText.split(',').map((tag) => tag.trim()).filter(Boolean) })}
        />
      </div>
      <TextField label="Summary" info={fieldNote('library.summary')} multiline value={record.summary} onChange={(value) => patch({ summary: value })} />
      <TextField label="Lessons learned" info={fieldNote('library.lessons')} multiline value={record.lessons} onChange={(value) => patch({ lessons: value })} />
      <div className="block text-sm">
        <span className="inline-flex items-center gap-1">Attach a file <InfoTip {...fieldNote('library.file')} /></span>
        <input className="mt-1 block text-sm" aria-label="Attach a file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.csv,.txt,.md,.json,.xls,.xlsx,.ods,.tsv" onChange={async (event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          try {
            await onUpload(file)
            setLocalError(null)
          } catch (caught) {
            setLocalError(caught instanceof Error ? caught.message : 'Could not store that file.')
          }
        }} />
      </div>
      {localError ? <p className="text-sm text-fail">{localError}</p> : null}
      <ul className="space-y-1 text-sm">
        {files.map((file) => (
          <li key={file.id} className="flex items-center justify-between gap-2">
            <button type="button" className="truncate text-left text-accent-2 underline-offset-2 hover:underline" onClick={() => downloadBlob(file.name, file.blob)}>{file.name}</button>
            <button type="button" className="text-xs text-fail" onClick={() => onDropFile(file.id)}>Remove</button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onStart} disabled={!record.snapshot}>Start project from this</Button>
        <Button variant="danger" onClick={() => onDelete()}>Delete record</Button>
      </div>
    </div>
  )
}

function snapshotState(app: ReturnType<typeof useApp>) {
  return {
    version: 2 as const,
    theme: app.theme,
    activeMaterialId: app.materialId,
    activeProjectId: app.activeProjectId,
    projects: app.projects,
    calcs: app.calcs,
    bom: app.bom,
    stacks: app.stacks,
    cpk: app.cpk,
    fai: app.fai,
    fmea: app.fmea,
    risks: app.risks,
    todos: app.todos,
    gantt: app.gantt,
    checks: app.checks,
    takt: app.takt,
    drafts: {},
    lastHash: '',
    pendingHash: null,
    jointPresets: app.jointPresets ?? [],
    customFasteners: app.customFasteners ?? [],
    customMaterials: app.customMaterials ?? [],
  }
}
