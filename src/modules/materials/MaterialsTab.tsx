import { useEffect, useMemo, useState } from 'react'
import { CustomLibrary } from '@/components/CustomLibrary'
import { CheckField, TextField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import {
  FAMILY_LABEL,
  MATERIALS,
  densityKgM3,
  shearPa,
  type Material,
  type MaterialFamily,
} from '@/data/materials'
import { sig } from '@/lib/format'
import { useApp } from '@/state/useApp'

type SortKey = 'name' | 'youngGPa' | 'shear' | 'poisson' | 'yieldMPa' | 'ultimateMPa' | 'densityGcm3' | 'cte' | 'k'

const FAMILIES: Array<MaterialFamily | 'all'> = ['all', 'aluminum', 'steel', 'stainless', 'titanium', 'polymer', 'composite']

export function MaterialsTab() {
  const { materialId, setMaterialId, route } = useApp()
  const focusId = route.name === 'materials' ? route.materialId : undefined
  const [query, setQuery] = useState('')
  const [family, setFamily] = useState<MaterialFamily | 'all'>('all')
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [direction, setDirection] = useState<1 | -1>(1)
  const [compare, setCompare] = useState<string[]>([])
  const [selected, setSelected] = useState<string>(focusId ?? materialId)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!focusId) return
    setSelected(focusId)
    setQuery('')
    setFamily('all')
    const frame = requestAnimationFrame(() => {
      document.getElementById(`material-${focusId}`)?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [focusId])

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const filtered = MATERIALS.filter((material) => {
      if (family !== 'all' && material.family !== family) return false
      if (!needle) return true
      return `${material.name} ${material.condition} ${material.notes} ${material.source}`.toLowerCase().includes(needle)
    })
    const valueOf = (material: Material) => {
      switch (sortKey) {
        case 'name':
          return material.name
        case 'shear':
          return shearPa(material) ?? -1
        case 'poisson':
          return material.poisson ?? -1
        case 'yieldMPa':
          return material.yieldMPa ?? -1
        case 'ultimateMPa':
          return material.ultimateMPa ?? -1
        case 'cte':
          return material.ctePerK
        case 'k':
          return material.conductivityWmK ?? -1
        default:
          return material[sortKey]
      }
    }
    return [...filtered].sort((a, b) => {
      const left = valueOf(a)
      const right = valueOf(b)
      if (typeof left === 'string' && typeof right === 'string') return left.localeCompare(right) * direction
      return ((left as number) - (right as number)) * direction
    })
  }, [direction, family, query, sortKey])

  const selectedMaterial = MATERIALS.find((material) => material.id === selected) ?? null
  const compared = compare.map((id) => MATERIALS.find((material) => material.id === id)).filter((material): material is Material => Boolean(material))

  function toggleSort(key: SortKey) {
    if (sortKey === key) setDirection((current) => (current === 1 ? -1 : 1))
    else {
      setSortKey(key)
      setDirection(key === 'name' ? 1 : -1)
    }
  }

  function toggleCompare(id: string) {
    setNotice('')
    setCompare((current) => {
      if (current.includes(id)) return current.filter((entry) => entry !== id)
      if (current.length >= 3) {
        setNotice('Compare up to three materials.')
        return current
      }
      return [...current, id]
    })
  }

  return (
    <section>
      <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">Library</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Materials</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Typical published room-temperature properties for production-equipment stock. Not allowables, and not a place to paste company data. G is E/2(1+ν) unless the material is anisotropic.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <TextField label="Search" info={fieldNote('materials.search')} value={query} onChange={setQuery} placeholder="Search 6061, PEEK, H900…" />
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {FAMILIES.map((entry) => (
          <button
            key={entry}
            type="button"
            onClick={() => setFamily(entry)}
            className={`shrink-0 rounded-full border px-3 py-1 text-sm ${family === entry ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-panel'}`}
          >
            {entry === 'all' ? 'All' : FAMILY_LABEL[entry]}
          </button>
        ))}
      </div>
      {notice ? <p className="mt-2 text-sm text-warn">{notice}</p> : null}
      <MaterialDetail material={selectedMaterial} activeId={materialId} onUse={setMaterialId} />
      <Comparison materials={compared} />
      <div className="mt-3 overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-panel-2 text-[11px] tracking-wide text-muted uppercase">
            <tr>
              <th className="px-3 py-2 font-medium">Compare</th>
              <SortHead label="Material" active={sortKey === 'name'} onClick={() => toggleSort('name')} />
              <SortHead label="E GPa" active={sortKey === 'youngGPa'} onClick={() => toggleSort('youngGPa')} />
              <SortHead label="G GPa" active={sortKey === 'shear'} onClick={() => toggleSort('shear')} />
              <SortHead label="ν" active={sortKey === 'poisson'} onClick={() => toggleSort('poisson')} />
              <SortHead label="Sy MPa" active={sortKey === 'yieldMPa'} onClick={() => toggleSort('yieldMPa')} />
              <SortHead label="Sut MPa" active={sortKey === 'ultimateMPa'} onClick={() => toggleSort('ultimateMPa')} />
              <SortHead label="ρ" active={sortKey === 'densityGcm3'} onClick={() => toggleSort('densityGcm3')} />
              <SortHead label="CTE" active={sortKey === 'cte'} onClick={() => toggleSort('cte')} />
              <SortHead label="k" active={sortKey === 'k'} onClick={() => toggleSort('k')} />
            </tr>
          </thead>
          <tbody>
            {rows.map((material) => {
              const active = material.id === materialId
              const shear = shearPa(material)
              return (
                <tr id={`material-${material.id}`} key={material.id} className={`scroll-mt-24 border-t border-line ${focusId === material.id ? 'bg-accent/20 ring-2 ring-inset ring-accent' : active ? 'bg-accent/10' : 'bg-panel'}`}>
                  <td className="px-3 py-2">
                    <CheckField info={fieldNote('materials.compare')} label="" checked={compare.includes(material.id)} onChange={() => toggleCompare(material.id)} />
                  </td>
                  <td className="px-3 py-2">
                    <button type="button" className="text-left" onClick={() => setSelected(material.id)}>
                      <span className="font-medium">{material.name}</span>
                      <span className="mt-0.5 block text-xs text-muted">{material.condition}</span>
                    </button>
                  </td>
                  <Td>{sig(material.youngGPa, 3)}</Td>
                  <Td>{shear == null ? '—' : sig(shear / 1e9, 3)}</Td>
                  <Td>{material.poisson == null ? '—' : material.poisson.toFixed(2)}</Td>
                  <Td>{material.yieldMPa == null ? '—' : sig(material.yieldMPa, 3)}</Td>
                  <Td>{material.ultimateMPa == null ? '—' : sig(material.ultimateMPa, 3)}</Td>
                  <Td>{sig(material.densityGcm3, 3)}</Td>
                  <Td>{sig(material.ctePerK * 1e6, 3)}</Td>
                  <Td>{material.conductivityWmK == null ? '—' : sig(material.conductivityWmK, 3)}</Td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">CTE is µm/m·K. Density is g/cm³. k is W/m·K. Click a name for the source. The detail sits above the table. The rows above are the built-in catalog.</p>
      <div className="mt-6"><CustomLibrary /></div>
    </section>
  )
}

function MaterialDetail({
  material,
  activeId,
  onUse,
}: {
  material: Material | null
  activeId: string
  onUse: (id: string) => void
}) {
  if (!material) return null
  return (
    <article className="mt-4 rounded-lg border border-line bg-panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{material.name}</h2>
          <p className="text-sm text-muted">{material.condition} · {FAMILY_LABEL[material.family]}</p>
        </div>
        <Button variant={material.id === activeId ? 'secondary' : 'default'} onClick={() => onUse(material.id)}>
          {material.id === activeId ? 'In the calculators' : 'Use in calculators'}
        </Button>
      </div>
      <p className="mt-3 text-sm">{material.strengthBasis}</p>
      <p className="mt-2 text-sm text-muted">{material.notes}</p>
      <p className="mt-2 text-sm text-muted">{material.source}</p>
      <p className="num mt-2 text-xs text-muted">
        {sig(densityKgM3(material), 4)} kg/m³
        {material.isotropic ? '' : ' · anisotropic, do not invent G from E and ν'}
      </p>
    </article>
  )
}

function Comparison({ materials }: { materials: Material[] }) {
  if (materials.length === 0) return null
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-sm">
        <thead className="bg-panel-2">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Property</th>
            {materials.map((material) => (
              <th key={material.id} className="px-3 py-2 text-left font-medium">{material.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <CompareRow label="E, GPa" values={materials.map((material) => sig(material.youngGPa, 3))} />
          <CompareRow label="G, GPa" values={materials.map((material) => {
            const shear = shearPa(material)
            return shear == null ? '—' : sig(shear / 1e9, 3)
          })} />
          <CompareRow label="Sy, MPa" values={materials.map((material) => (material.yieldMPa == null ? '—' : sig(material.yieldMPa, 3)))} />
          <CompareRow label="Sut, MPa" values={materials.map((material) => (material.ultimateMPa == null ? '—' : sig(material.ultimateMPa, 3)))} />
          <CompareRow label="Density, g/cm³" values={materials.map((material) => sig(material.densityGcm3, 3))} />
          <CompareRow label="CTE, µm/m·K" values={materials.map((material) => sig(material.ctePerK * 1e6, 3))} />
          <CompareRow label="k, W/m·K" values={materials.map((material) => (material.conductivityWmK == null ? '—' : sig(material.conductivityWmK, 3)))} />
        </tbody>
      </table>
    </div>
  )
}

function SortHead({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <th className="px-3 py-2 font-medium">
      <button type="button" className={active ? 'text-ink' : ''} onClick={onClick}>{label}</button>
    </th>
  )
}

function Td({ children }: { children: string }) {
  return <td className="num px-3 py-2">{children}</td>
}

function CompareRow({ label, values }: { label: string; values: string[] }) {
  return (
    <tr className="border-t border-line">
      <th className="px-3 py-2 text-left font-medium text-muted">{label}</th>
      {values.map((value, index) => (
        <td key={`${label}-${index}`} className="num px-3 py-2">{value}</td>
      ))}
    </tr>
  )
}
