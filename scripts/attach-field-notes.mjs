import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const notesSrc = readFileSync(join(root, 'src/data/labelNotes.ts'), 'utf8')
const notes = new Set([...notesSrc.matchAll(/put\('([^']*)'/g)].map((match) => match[1]))

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (path.endsWith('.tsx')) out.push(path)
  }
  return out
}

function scanTagEnd(source, start) {
  let i = start
  let brace = 0
  let quote = ''
  while (i < source.length) {
    const char = source[i]
    if (quote) {
      if (char === '\\') {
        i += 2
        continue
      }
      if (char === quote) quote = ''
      i++
      continue
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char
      i++
      continue
    }
    if (char === '{') brace++
    else if (char === '}') brace--
    else if (char === '>' && brace === 0) return i + 1
    i++
  }
  throw new Error('unclosed tag')
}

const NAMES = ['UnitField', 'SelectField', 'ListField', 'MaterialField', 'Segmented']
const skip = new Set(['UnitField.tsx', 'ui.tsx', 'InfoTip.tsx', 'ListField.tsx', 'MaterialField.tsx'])
const defs = []
const planned = []

function labelOf(tag) {
  if (tag.includes('label={field.name}')) return { kind: 'eq-input' }
  if (tag.includes('Target ${')) return { kind: 'eq-target' }
  if (tag.includes("spec.load === 'force'")) return { kind: 'note', label: 'Point or uniform load' }
  if (tag.includes("Material 1' : 'Material'") || tag.includes('Material 1')) return { kind: 'note', label: 'Material 1 or 2' }
  if (tag.includes('Area, optional') || tag.includes("Area 1'")) return { kind: 'note', label: 'Area or area 1' }
  if (tag.includes('Layer ${')) return { kind: 'note', label: 'Material' }
  const quoted = /label="([^"]*)"/.exec(tag)
  if (quoted) return { kind: 'note', label: quoted[1] }
  if (tag.includes('<MaterialField')) return { kind: 'note', label: 'Material' }
  return null
}

const files = walk(join(root, 'src')).filter((file) => !skip.has(basename(file)))
for (const file of files) {
  const source = readFileSync(file, 'utf8')
  for (const name of NAMES) {
    const needle = `<${name}`
    let index = 0
    while ((index = source.indexOf(needle, index)) !== -1) {
      const next = source[index + needle.length]
      if (next !== ' ' && next !== '\n' && next !== '\t' && next !== '>' && next !== '/') {
        index += needle.length
        continue
      }
      const end = scanTagEnd(source, index)
      const tag = source.slice(index, end)
      if (!/\binfo=/.test(tag)) {
        const decided = labelOf(tag)
        if (!decided) {
          console.error('NO LABEL', file, tag.slice(0, 160))
          process.exitCode = 1
        } else if (decided.kind === 'note' && !notes.has(decided.label)) {
          console.error('NO NOTE', decided.label)
          process.exitCode = 1
        } else planned.push(file)
      }
      index = end
    }
  }
}
if (process.exitCode) {
  console.error('fix notes before attaching', planned.length)
  process.exit(process.exitCode)
}

for (const file of files) {
  let source = readFileSync(file, 'utf8')
  const edits = []
  for (const name of NAMES) {
    const needle = `<${name}`
    let index = 0
    while ((index = source.indexOf(needle, index)) !== -1) {
      const next = source[index + needle.length]
      if (next !== ' ' && next !== '\n' && next !== '\t' && next !== '>' && next !== '/') {
        index += needle.length
        continue
      }
      const end = scanTagEnd(source, index)
      const tag = source.slice(index, end)
      if (!/\binfo=/.test(tag)) edits.push({ index, end, tag, name })
      index = end
    }
  }
  edits.sort((a, b) => b.index - a.index)
  let used = false
  const stem = basename(file, '.tsx').replace(/[^a-z0-9]+/gi, '').toLowerCase()
  let n = 0
  for (const edit of edits.reverse()) {
    /* filled below in forward order */
  }
  const forward = [...edits].sort((a, b) => a.index - b.index)
  let cursor = 0
  let nextSource = ''
  for (const edit of forward) {
    const decided = labelOf(edit.tag)
    if (!decided) {
      console.error('NO LABEL', file, edit.tag.slice(0, 180))
      process.exitCode = 1
      continue
    }
    let expr
    if (decided.kind === 'eq-input') expr = 'fieldNote(`eq.${equation.id}.${field.id}`)'
    else if (decided.kind === 'eq-target') expr = 'fieldNote(`eq.${equation.id}.target`)'
    else {
      if (!notes.has(decided.label)) {
        console.error('NO NOTE', decided.label, 'in', file)
        process.exitCode = 1
        continue
      }
      const id = `${stem}.${n++}`
      defs.push({ id, label: decided.label, dimension: /dimension="([^"]+)"/.exec(edit.tag)?.[1] ?? '' })
      expr = `fieldNote("${id}")`
    }
    used = true
    nextSource += source.slice(cursor, edit.index + edit.name.length + 1)
    nextSource += ` info={${expr}}`
    nextSource += source.slice(edit.index + edit.name.length + 1, edit.end)
    cursor = edit.end
  }
  nextSource += source.slice(cursor)
  if (process.exitCode) continue
  if (used && !nextSource.includes("from '@/data/fieldNotes'")) {
    const importLine = "import { fieldNote } from '@/data/fieldNotes'\n"
    const firstImport = nextSource.indexOf('import ')
    nextSource = firstImport === -1 ? importLine + nextSource : nextSource.slice(0, firstImport) + importLine + nextSource.slice(firstImport)
  }
  if (used) writeFileSync(file, nextSource)
}

if (process.exitCode) process.exit(process.exitCode)

const body = `/** Generated by scripts/attach-field-notes.mjs. One entry per calculator input. */
export const FIELD_DEFS: { id: string; label: string; dimension: string }[] = [
${defs.map((def) => `  { id: ${JSON.stringify(def.id)}, label: ${JSON.stringify(def.label)}, dimension: ${JSON.stringify(def.dimension)} },`).join('\n')}
]
`
writeFileSync(join(root, 'src/data/registeredFields.ts'), body)
console.log('attached', defs.length, 'notes')
