import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fieldNote, registeredInputs } from '@/data/fieldNotes'

const root = join(process.cwd(), 'src')
const names = ['UnitField', 'SelectField', 'ListField', 'MaterialField', 'TextField', 'CellInput', 'CellSelect', 'CheckField', 'Segmented']

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (path.endsWith('.tsx')) out.push(path)
  }
  return out
}

function scanTagEnd(source: string, start: number): number {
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
  return source.length
}

describe('input info notes', () => {
  it('gives every registered input a description, units, and a typical value', () => {
    const rows = registeredInputs()
    expect(rows.length).toBeGreaterThan(400)
    for (const row of rows) {
      expect(row.body.trim().length, `${row.id} ${row.title}`).toBeGreaterThan(24)
      expect(row.units.trim(), row.id).not.toBe('')
      expect(row.typical.trim(), row.id).not.toBe('')
      expect(row.title.trim(), row.id).not.toBe('')
    }
  })

  it('puts an info note on every input component', () => {
    const missing: string[] = []
    for (const file of walk(root)) {
      if (file.endsWith('UnitField.tsx') || file.endsWith('ui.tsx') || file.endsWith('InfoTip.tsx') || file.endsWith('ListField.tsx')) continue
      const source = readFileSync(file, 'utf8')
      for (const name of names) {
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
          if (!/\binfo=/.test(tag)) missing.push(`${file}:${tag.slice(0, 80)}`)
          const literal = /fieldNote\("([^"]+)"\)/.exec(tag)
          if (literal) expect(() => fieldNote(literal[1]), literal[1]).not.toThrow()
          index = end
        }
      }
    }
    expect(missing).toEqual([])
  })
})
