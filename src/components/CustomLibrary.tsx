import { useState } from 'react'
import { TextField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import { fastenerError, materialError, withoutId, type CustomFastener, type CustomMaterial } from '@/lib/customLibrary'
import { useApp } from '@/state/useApp'

const FASTENER: CustomFastener = {
  id: '',
  name: '',
  nominal: '12 mm',
  pitch: '1.75 mm',
  tensileArea: '84.3 mm^2',
  proof: '830 MPa',
  yield: '940 MPa',
  ultimate: '1040 MPa',
}

const MATERIAL: CustomMaterial = {
  id: '',
  name: '',
  modulus: '200 GPa',
  expansion: '12 ppm/K',
  yield: '250 MPa',
  ultimate: '400 MPa',
  density: '7850 kg/m^3',
}

/** User fasteners and materials. Built-in catalog rows stay read-only. */
export function CustomLibrary() {
  const { customFasteners, customMaterials, mutate } = useApp()
  const [fastener, setFastener] = useState(FASTENER)
  const [material, setMaterial] = useState(MATERIAL)
  const fastenerMessage = fastenerError({ ...fastener, name: fastener.name || 'Draft' })
  const materialMessage = material.name.trim() ? materialError(material) : null

  return (
    <section className="space-y-4 rounded-lg border border-line bg-panel p-4">
      <div>
        <h2 className="font-semibold">Your fasteners and materials</h2>
        <p className="mt-1 text-sm text-muted">Built-in grades and alloys stay read-only. These rows are yours, they stay in this browser, and they travel in the backup. Delete asks first.</p>
      </div>
      <Editor
        title="Fastener"
        fields={[
          ['name', 'Name', fastener.name, 'custom.fastenerName'],
          ['nominal', 'Nominal', fastener.nominal, 'custom.nominal'],
          ['pitch', 'Pitch', fastener.pitch, 'custom.pitch'],
          ['tensileArea', 'Tensile area', fastener.tensileArea, 'custom.area'],
          ['proof', 'Proof', fastener.proof, 'custom.proof'],
          ['yield', 'Yield', fastener.yield, 'custom.fy'],
          ['ultimate', 'Ultimate', fastener.ultimate, 'custom.fu'],
        ]}
        onChange={(key, value) => setFastener((current) => ({ ...current, [key]: value }))}
        error={fastener.name.trim() ? fastenerMessage : null}
        onSave={() => {
          if (!fastener.name.trim() || fastenerError(fastener)) return
          const row = { ...fastener, id: fastener.id || crypto.randomUUID() }
          mutate((state) => ({
            ...state,
            customFasteners: [row, ...state.customFasteners.filter((entry) => entry.id !== row.id)],
          }))
          setFastener(FASTENER)
        }}
      />
      <ul className="space-y-1 text-sm">
        {(customFasteners ?? []).map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-2">
            <span>{row.name} · {row.nominal} × {row.pitch}</span>
            <span className="flex gap-2">
              <button type="button" className="text-xs text-accent-2" onClick={() => setFastener(row)}>Edit</button>
              <button type="button" className="text-xs text-fail" onClick={() => { if (window.confirm(`Delete ${row.name}?`)) mutate((state) => ({ ...state, customFasteners: withoutId(state.customFasteners, row.id) })) }}>Delete</button>
            </span>
          </li>
        ))}
      </ul>
      <Editor
        title="Material"
        fields={[
          ['name', 'Name', material.name, 'custom.materialName'],
          ['modulus', 'Modulus', material.modulus, 'custom.modulus'],
          ['expansion', 'Expansion', material.expansion, 'custom.expansion'],
          ['yield', 'Yield', material.yield, 'custom.yield'],
          ['ultimate', 'Ultimate', material.ultimate, 'custom.ultimate'],
          ['density', 'Density', material.density, 'custom.density'],
        ]}
        onChange={(key, value) => setMaterial((current) => ({ ...current, [key]: value }))}
        error={materialMessage}
        onSave={() => {
          if (materialError(material)) return
          const row = { ...material, id: material.id || crypto.randomUUID() }
          mutate((state) => ({
            ...state,
            customMaterials: [row, ...state.customMaterials.filter((entry) => entry.id !== row.id)],
          }))
          setMaterial(MATERIAL)
        }}
      />
      <ul className="space-y-1 text-sm">
        {(customMaterials ?? []).map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-2">
            <span>{row.name} · {row.modulus}</span>
            <span className="flex gap-2">
              <button type="button" className="text-xs text-accent-2" onClick={() => setMaterial(row)}>Edit</button>
              <button type="button" className="text-xs text-fail" onClick={() => { if (window.confirm(`Delete ${row.name}?`)) mutate((state) => ({ ...state, customMaterials: withoutId(state.customMaterials, row.id) })) }}>Delete</button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Editor({
  title,
  fields,
  onChange,
  error,
  onSave,
}: {
  title: string
  fields: [string, string, string, string][]
  onChange: (key: string, value: string) => void
  error: string | null
  onSave: () => void
}) {
  return (
    <div>
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {fields.map(([key, label, value, note]) => (
          <TextField key={key} label={label} info={fieldNote(note)} value={value} onChange={(next) => onChange(key, next)} />
        ))}
      </div>
      {error ? <p className="mt-1 text-xs text-fail">{error}</p> : null}
      <Button className="mt-2" size="sm" onClick={onSave} disabled={error != null}>Save {title.toLowerCase()}</Button>
    </div>
  )
}
