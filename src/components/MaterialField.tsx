import { FAMILY_LABEL, MATERIALS, materialById, type MaterialFamily } from '@/data/materials'
import { SelectField } from '@/components/UnitField'
import { useApp } from '@/state/useApp'

const ORDER: MaterialFamily[] = ['aluminum', 'steel', 'stainless', 'titanium', 'polymer', 'composite']

export function MaterialField({
  label = 'Material',
  value,
  onChange,
}: {
  label?: string
  value: string
  onChange: (id: string) => void
}) {
  const { materialId, setMaterialId } = useApp()
  const material = materialById(value)
  return (
    <div>
      <SelectField
        label={label}
        value={value}
        onChange={(id) => {
          onChange(id)
          setMaterialId(id)
        }}
      >
        {ORDER.map((family) => (
          <optgroup key={family} label={FAMILY_LABEL[family]}>
            {MATERIALS.filter((entry) => entry.family === family).map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name} · {entry.condition}
              </option>
            ))}
          </optgroup>
        ))}
      </SelectField>
      <div className="mt-1 flex items-start justify-between gap-2 text-xs text-muted">
        <p>{material ? material.strengthBasis : 'Pick a material.'}</p>
        {value !== materialId ? (
          <button type="button" className="shrink-0 text-accent-2 underline-offset-2 hover:underline" onClick={() => onChange(materialId)}>
            Use bench material
          </button>
        ) : null}
      </div>
    </div>
  )
}
