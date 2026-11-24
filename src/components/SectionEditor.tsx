import { SelectField, UnitField } from '@/components/UnitField'
import { EXTRUSIONS, EXTRUSION_SERIES, extrusionById } from '@/data/extrusions'

const SHAPES = [
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'round', label: 'Round' },
  { id: 'tube', label: 'Round tube' },
  { id: 'rect-tube', label: 'Rect. tube' },
  { id: 'i-beam', label: 'I-beam' },
  { id: 'extrusion', label: 'Extrusion' },
] as const

export function SectionEditor({
  values,
  set,
}: {
  values: Record<string, string>
  set: (key: string, value: string) => void
}) {
  const shape = values.shape || 'rectangle'
  const profile = shape === 'extrusion' ? extrusionById(values.extrusionId) : undefined
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1">
        {SHAPES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => set('shape', entry.id)}
            className={`rounded-md border px-2.5 py-1.5 text-sm ${shape === entry.id ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-panel text-ink hover:bg-panel-2'}`}
          >
            {entry.label}
          </button>
        ))}
      </div>
      {shape === 'rectangle' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <UnitField label="Width b" symbol="b" dimension="length" value={values.rectW ?? ''} onChange={(value) => set('rectW', value)} hint="Horizontal size." />
          <UnitField label="Height h" symbol="h" dimension="length" value={values.rectH ?? ''} onChange={(value) => set('rectH', value)} hint="Ix uses this as the depth." />
        </div>
      ) : null}
      {shape === 'round' ? (
        <UnitField label="Diameter" symbol="d" dimension="length" value={values.dia ?? ''} onChange={(value) => set('dia', value)} />
      ) : null}
      {shape === 'tube' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <UnitField label="Outside diameter" symbol="Do" dimension="length" value={values.tubeOd ?? ''} onChange={(value) => set('tubeOd', value)} />
          <UnitField label="Inside diameter" symbol="Di" dimension="length" value={values.tubeId ?? ''} onChange={(value) => set('tubeId', value)} />
        </div>
      ) : null}
      {shape === 'rect-tube' ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <UnitField label="Width" dimension="length" value={values.rtW ?? ''} onChange={(value) => set('rtW', value)} />
          <UnitField label="Height" dimension="length" value={values.rtH ?? ''} onChange={(value) => set('rtH', value)} />
          <UnitField label="Wall" symbol="t" dimension="length" value={values.rtWall ?? ''} onChange={(value) => set('rtWall', value)} />
        </div>
      ) : null}
      {shape === 'i-beam' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <UnitField label="Height" symbol="h" dimension="length" value={values.ibH ?? ''} onChange={(value) => set('ibH', value)} />
          <UnitField label="Flange width" symbol="bf" dimension="length" value={values.ibB ?? ''} onChange={(value) => set('ibB', value)} />
          <UnitField label="Flange thickness" symbol="tf" dimension="length" value={values.ibTf ?? ''} onChange={(value) => set('ibTf', value)} />
          <UnitField label="Web thickness" symbol="tw" dimension="length" value={values.ibTw ?? ''} onChange={(value) => set('ibTw', value)} />
        </div>
      ) : null}
      {shape === 'extrusion' ? (
        <div className="space-y-2">
          <SelectField label="Profile" value={values.extrusionId ?? ''} onChange={(value) => set('extrusionId', value)}>
            {EXTRUSION_SERIES.map((series) => (
              <optgroup key={series} label={series}>
                {EXTRUSIONS.filter((entry) => entry.series === series).map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectField>
          {profile ? (
            <p className="text-xs leading-relaxed text-muted">
              {profile.note} Source: {profile.source}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
