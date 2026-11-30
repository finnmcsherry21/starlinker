import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { registeredInputs } from '@/data/fieldNotes'
import { FIELD_DEFS } from '@/data/registeredFields'
import { searchBench } from '@/lib/search'

const pages = [
  { file: 'src/modules/calculators/LocatingCalc.tsx', id: 'locating', queries: ['locating pin', 'diamond pin', 'dowel'] },
  { file: 'src/modules/calculators/GearCalc.tsx', id: 'spur', queries: ['spur gear', 'lewis', 'tooth bending'] },
  { file: 'src/modules/calculators/TrainCalc.tsx', id: 'train', queries: ['gear train', 'gearbox', 'idler'] },
  { file: 'src/modules/calculators/MotorCalc.tsx', id: 'motor', queries: ['motor', 'servo', 'stepper', 'motion profile', 'rms torque', 'inertia ratio'] },
  { file: 'src/modules/calculators/BeltChainCalc.tsx', id: 'beltdrive', queries: ['timing belt', 'roller chain', 'v-belt', 'htd', 'gt2'] },
  { file: 'src/modules/calculators/SheetCalc.tsx', id: 'sheet', queries: ['sheet metal', 'bend allowance', 'k factor', 'gauge', 'press brake'] },
  { file: 'src/modules/suppliers/SuppliersTab.tsx', id: 'page-suppliers', queries: ['supplier', 'vendor', 'mcmaster'] },
]

describe('newest calculator pages', () => {
  it('registers every field, with a note and a picture, and search finds the page', () => {
    const ids = new Set(FIELD_DEFS.map((field) => field.id))
    const notes = new Map(registeredInputs().map((row) => [row.id, row]))
    for (const page of pages) {
      const source = readFileSync(page.file, 'utf8')
      const found = [...source.matchAll(/fieldNote\((['"])([^'"]+)\1\)/g)].map((match) => match[2] ?? '')
      expect(found.length, page.id).toBeGreaterThan(5)
      for (const id of new Set(found)) {
        expect(ids.has(id), `${page.id} ${id}`).toBe(true)
        const note = notes.get(id)
        expect(note?.body.trim().length, id).toBeGreaterThan(24)
        expect(note?.typical.trim(), id).not.toBe('')
        expect(note?.units.trim(), id).not.toBe('')
        expect(note?.figure, id).toBeTruthy()
      }
      for (const query of page.queries) {
        expect(searchBench(query).some((hit) => hit.id === page.id), `${page.id} ${query}`).toBe(true)
      }
    }
  })
})
