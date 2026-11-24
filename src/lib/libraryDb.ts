export type LibraryKind = 'machine' | 'note' | 'template'

export type LibraryRecord = {
  id: string
  title: string
  kind: LibraryKind
  tags: string[]
  lessons: string
  summary: string
  createdAt: string
  updatedAt: string
  snapshot: unknown | null
}

export type StoredFile = {
  id: string
  recordId: string
  name: string
  mime: string
  blob: Blob
}

const DB_NAME = 'bench-library'
const DB_VERSION = 1
const ALLOWED = /\.(pdf|png|jpe?g|webp|gif|csv|txt|md|json|xls|xlsx|ods|tsv)$/i
export const MAX_FILE_BYTES = 20 * 1024 * 1024

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('records')) db.createObjectStore('records', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open the library database.'))
  })
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Library request failed.'))
  })
}

export async function listRecords(): Promise<LibraryRecord[]> {
  const db = await openDb()
  const rows = await requestToPromise(db.transaction('records').objectStore('records').getAll() as IDBRequest<LibraryRecord[]>)
  db.close()
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function saveRecord(record: LibraryRecord): Promise<void> {
  const db = await openDb()
  const tx = db.transaction('records', 'readwrite')
  tx.objectStore('records').put(record)
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Could not save that record.'))
    tx.onabort = () => reject(tx.error ?? new Error('Could not save that record.'))
  })
  db.close()
}

export async function deleteRecord(id: string): Promise<void> {
  const db = await openDb()
  const files = await requestToPromise(db.transaction('files').objectStore('files').getAll() as IDBRequest<StoredFile[]>)
  const tx = db.transaction(['records', 'files'], 'readwrite')
  tx.objectStore('records').delete(id)
  for (const file of files) {
    if (file.recordId === id) tx.objectStore('files').delete(file.id)
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Could not delete that record.'))
  })
  db.close()
}

export function assertLibraryFile(file: File) {
  if (!ALLOWED.test(file.name)) {
    throw new Error('Use a PDF, image, CSV, spreadsheet, or text note. Other file types stay out of the library.')
  }
  if (file.size > MAX_FILE_BYTES) throw new Error('That file is over 20 MB. Split it or keep it outside the library.')
  if (file.size === 0) throw new Error('That file is empty.')
}

export async function addLibraryFile(recordId: string, file: File): Promise<StoredFile> {
  assertLibraryFile(file)
  const stored: StoredFile = {
    id: crypto.randomUUID(),
    recordId,
    name: file.name,
    mime: file.type || 'application/octet-stream',
    blob: file,
  }
  const db = await openDb()
  await requestToPromise(db.transaction('files', 'readwrite').objectStore('files').put(stored))
  db.close()
  return stored
}

export async function listFiles(recordId?: string): Promise<StoredFile[]> {
  const db = await openDb()
  const rows = await requestToPromise(db.transaction('files').objectStore('files').getAll() as IDBRequest<StoredFile[]>)
  db.close()
  return recordId ? rows.filter((file) => file.recordId === recordId) : rows
}

export async function deleteFile(id: string): Promise<void> {
  const db = await openDb()
  await requestToPromise(db.transaction('files', 'readwrite').objectStore('files').delete(id))
  db.close()
}

export async function replaceLibrary(records: LibraryRecord[], files: StoredFile[]): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(['records', 'files'], 'readwrite')
  tx.objectStore('records').clear()
  tx.objectStore('files').clear()
  for (const record of records) tx.objectStore('records').put(record)
  for (const file of files) tx.objectStore('files').put(file)
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Could not restore the library.'))
  })
  db.close()
}
