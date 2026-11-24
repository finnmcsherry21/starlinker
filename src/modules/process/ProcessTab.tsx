import { useMemo, useState, type ReactNode } from 'react'
import { Page } from '@/components/Page'
import { Callout } from '@/components/Readout'
import { Input } from '@/components/ui'
import { adviseProcess, type ProcessDuty, type ProcessGeometry, type ProcessMaterial } from '@/lib/processAdvisor'
import { parseLooseNumber } from '@/lib/validate'

export function ProcessTab() {
  const [material, setMaterial] = useState<ProcessMaterial>('aluminum')
  const [geometry, setGeometry] = useState<ProcessGeometry>('frame')
  const [duty, setDuty] = useState<ProcessDuty>('tooling')
  const [quantity, setQuantity] = useState('2')
  const [tolerance, setTolerance] = useState('0.2')
  const result = useMemo(() => {
    try {
      return {
        error: null as string | null,
        rows: adviseProcess({
          material,
          geometry,
          duty,
          quantity: parseLooseNumber(quantity, 'Quantity'),
          toleranceMm: parseLooseNumber(tolerance, 'Tolerance'),
        }),
      }
    } catch (caught) {
      return { error: caught instanceof Error ? caught.message : 'Check the inputs.', rows: [] }
    }
  }, [duty, geometry, material, quantity, tolerance])

  return (
    <Page
      kicker="Project"
      title="Process advisor"
      lede="A first cut at how to make a low-quantity tool part. Cost marks and lead times are shop-scale guidance, not a quote. Tight means under 0.1 mm."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Material">
          <select className="h-9 w-full rounded-md border border-line bg-panel px-2" value={material} onChange={(event) => setMaterial(event.target.value as ProcessMaterial)}>
            <option value="aluminum">Aluminum</option>
            <option value="steel">Steel</option>
            <option value="stainless">Stainless</option>
            <option value="polymer">Polymer</option>
            <option value="titanium">Titanium</option>
          </select>
        </Field>
        <Field label="Geometry">
          <select className="h-9 w-full rounded-md border border-line bg-panel px-2" value={geometry} onChange={(event) => setGeometry(event.target.value as ProcessGeometry)}>
            <option value="frame">Frame</option>
            <option value="prismatic">Prismatic / nest</option>
            <option value="rotational">Shaft or pin</option>
            <option value="sheet">Sheet or cover</option>
            <option value="wear">Wear surface</option>
          </select>
        </Field>
        <Field label="Duty">
          <select className="h-9 w-full rounded-md border border-line bg-panel px-2" value={duty} onChange={(event) => setDuty(event.target.value as ProcessDuty)}>
            <option value="prototype">Prototype / fit check</option>
            <option value="tooling">Production tool</option>
            <option value="structural">Structural</option>
          </select>
        </Field>
        <Field label="Quantity">
          <Input value={quantity} aria-label="Quantity" onChange={(event) => setQuantity(event.target.value)} />
        </Field>
        <Field label="Tolerance, mm">
          <Input value={tolerance} aria-label="Tolerance in millimetres" onChange={(event) => setTolerance(event.target.value)} />
        </Field>
      </div>
      {result.error ? <Callout tone="warn">{result.error}</Callout> : null}
      <div className="grid gap-3">
        {result.rows.map((row) => (
          <article key={row.id} className="rounded-lg border border-line bg-panel p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">{row.name}</h2>
              <span className={`text-xs font-semibold tracking-wide uppercase ${row.fit === 'good' ? 'text-pass' : row.fit === 'possible' ? 'text-warn' : 'text-fail'}`}>{row.fit}</span>
            </div>
            <p className="mt-1 text-sm text-muted">{row.cost} · {row.lead}</p>
            <p className="mt-2 text-sm">{row.why}</p>
          </article>
        ))}
      </div>
    </Page>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  )
}
