import { listRecords, replaceLibrary, saveRecord, type LibraryRecord, type StoredFile } from '@/lib/libraryDb'
import { mergePersisted, sanitizePersisted, toExport, type Persisted } from '@/lib/storage'

export async function buildBackupZip(notebook: Persisted, records: LibraryRecord[], files: StoredFile[]): Promise<Blob> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  zip.file('notebook.json', JSON.stringify(toExport(notebook), null, 2))
  zip.file('library/records.json', JSON.stringify(records, null, 2))
  for (const file of files) {
    zip.file(`library/files/${file.recordId}/${file.id}--${safeName(file.name)}`, file.blob)
  }
  return zip.generateAsync({ type: 'blob' })
}

export async function restoreBackup(file: File, mode: 'merge' | 'replace', current: Persisted): Promise<Persisted> {
  if (file.name.endsWith('.json') || file.type.includes('json')) {
    const notebook = sanitizePersisted(JSON.parse(await file.text()))
    if (!notebook) throw new Error('That JSON file is not a Bench notebook.')
    return mode === 'replace' ? { ...notebook, drafts: current.drafts } : mergePersisted(current, notebook)
  }
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const notebookFile = zip.file('notebook.json')
  const notebook = notebookFile ? sanitizePersisted(JSON.parse(await notebookFile.async('string'))) : null
  const recordsFile = zip.file('library/records.json')
  const records = recordsFile ? (JSON.parse(await recordsFile.async('string')) as LibraryRecord[]) : []
  if (!Array.isArray(records)) throw new Error('The library index in that zip is unreadable.')
  const files = await readFiles(zip, records)
  if (mode === 'replace') {
    await replaceLibrary(records, files)
  } else if (records.length) {
    const existing = new Set((await listRecords()).map((record) => record.id))
    for (const record of records) {
      const id = existing.has(record.id) ? crypto.randomUUID() : record.id
      await saveRecord({ ...record, id })
      const { addLibraryFile } = await import('@/lib/libraryDb')
      for (const item of files.filter((entry) => entry.recordId === record.id)) {
        await addLibraryFile(id, new File([item.blob], item.name, { type: item.mime }))
      }
    }
  }
  if (!notebook) return current
  return mode === 'replace' ? { ...notebook, drafts: current.drafts } : mergePersisted(current, notebook)
}

async function readFiles(zip: import('jszip'), records: LibraryRecord[]): Promise<StoredFile[]> {
  const known = new Set(records.map((record) => record.id))
  const files: StoredFile[] = []
  for (const entry of Object.values(zip.files)) {
    const match = entry.name.match(/^library\/files\/([^/]+)\/([^/]+)--(.+)$/)
    if (!match || entry.dir) continue
    const recordId = match[1]
    if (!known.has(recordId)) continue
    files.push({
      id: match[2],
      recordId,
      name: match[3],
      mime: mimeFor(match[3]),
      blob: await entry.async('blob'),
    })
  }
  return files
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function safeName(name: string): string {
  return name.replace(/[^\w.\- ]+/g, '_').slice(0, 80)
}

function mimeFor(name: string): string {
  if (name.endsWith('.pdf')) return 'application/pdf'
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.csv')) return 'text/csv'
  if (name.endsWith('.json')) return 'application/json'
  return 'application/octet-stream'
}
