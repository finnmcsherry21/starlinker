import { useMemo, useState, type ReactNode } from 'react'
import { InfoTip } from '@/components/InfoTip'
import { Page } from '@/components/Page'
import { FieldLabel, Input, SelectBox } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import { adviseProcess, processEstimate, type ProcessDuty, type ProcessGeometry, type ProcessMaterial } from '@/lib/processAdvisor'
import { parseLooseNumber } from '@/lib/validate'

const GEOMETRY_TIP = {
  frame: { title: 'Frame / weldment', body: 'A structure of tubes or extrusions, usually welded or bolted at the joints. Think of a machine base or a guard frame.', units: '—', typical: 'Stored value stays “frame”.', figure: 'frame' as const },
  prismatic: { title: 'Prismatic block', body: 'A blocky part made by milling: a nest, a bracket, or a manifold. The stock is a plate or a bar.', units: '—', typical: 'Stored value stays “prismatic”.', figure: 'block' as const },
  rotational: { title: 'Round part', body: 'Something turned on a lathe: a shaft, a pin, or a bushing.', units: '—', typical: 'Stored value stays “rotational”.', figure: 'round' as const },
  sheet: { title: 'Sheet / thin cover', body: 'A thin part cut or bent from sheet: a cover, a shim, or a guard panel.', units: '—', typical: 'Stored value stays “sheet”.', figure: 'sheet' as const },
  wear: { title: 'Wear / contact surface', body: 'A surface that slides or bears: a guide, a pad, or a wear strip.', units: '—', typical: 'Stored value stays “wear”.', figure: 'wear' as const },
}

export function ProcessTab() {
  const [material, setMaterial] = useState<ProcessMaterial>('aluminum')
  const [geometry, setGeometry] = useState<ProcessGeometry>('frame')
  const [duty, setDuty] = useState<ProcessDuty>('tooling')
  const [quantity, setQuantity] = useState('2')
  const [tolerance, setTolerance] = useState('0.2')
  const quantityError = fieldError(quantity, 'Quantity', 1, true)
  const toleranceError = fieldError(tolerance, 'Tolerance', 0)
  const result = useMemo(() => {
    if (quantityError || toleranceError) return []
    return adviseProcess({
      material,
      geometry,
      duty,
      quantity: parseLooseNumber(quantity, 'Quantity'),
      toleranceMm: parseLooseNumber(tolerance, 'Tolerance'),
    })
  }, [duty, geometry, material, quantity, quantityError, tolerance, toleranceError])

  return (
    <Page
      kicker="Project"
      title="Process advisor"
      lede="A first cut at how to make a low-quantity tool part. The score ranks the fit. The dollar line is a setup plus a per-part rate, so a larger lot costs less each. Tolerance and finish are typical commercial bands, not a process capability study."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Material" info={fieldNote('process.material')}>
          <SelectBox aria-label="Material" value={material} onChange={(event) => setMaterial(event.target.value as ProcessMaterial)}>
            <option value="aluminum">Aluminum</option>
            <option value="steel">Steel</option>
            <option value="stainless">Stainless</option>
            <option value="polymer">Polymer</option>
            <option value="titanium">Titanium</option>
          </SelectBox>
        </Field>
        <Field label="Geometry" info={fieldNote('process.geometry')}>
          <div className="flex items-center gap-2">
            <SelectBox aria-label="Geometry" value={geometry} onChange={(event) => setGeometry(event.target.value as ProcessGeometry)}>
              <option value="frame">Frame / weldment (tube, extrusion structure)</option>
              <option value="prismatic">Prismatic block (machined nest, bracket, manifold)</option>
              <option value="rotational">Round part (shaft, pin, bushing)</option>
              <option value="sheet">Sheet / thin cover (bent or cut sheet)</option>
              <option value="wear">Wear / contact surface (slide, guide, pad)</option>
            </SelectBox>
            <InfoTip {...GEOMETRY_TIP[geometry]} />
          </div>
        </Field>
        <Field label="Duty" info={fieldNote('process.duty')}>
          <SelectBox aria-label="Duty" value={duty} onChange={(event) => setDuty(event.target.value as ProcessDuty)}>
            <option value="prototype">Prototype / fit check</option>
            <option value="tooling">Production tool</option>
            <option value="structural">Structural</option>
          </SelectBox>
        </Field>
        <Field label="Quantity" info={fieldNote('process.qty')} error={quantityError}>
          <Input value={quantity} aria-label="Quantity" aria-invalid={quantityError != null} onChange={(event) => setQuantity(event.target.value)} />
        </Field>
        <Field label="Tolerance, mm" info={fieldNote('process.tolerance')} error={toleranceError}>
          <Input value={tolerance} aria-label="Tolerance in millimetres" aria-invalid={toleranceError != null} onChange={(event) => setTolerance(event.target.value)} />
        </Field>
      </div>
      {quantityError || toleranceError ? <p className="text-sm text-fail">The ranking stays hidden until quantity and tolerance are valid.</p> : (
      <div className="grid gap-3">
        {result.map((row) => (
          <article key={row.id} className="rounded-lg border border-line bg-panel p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">{row.name}</h2>
              <span className={`text-xs font-semibold tracking-wide uppercase ${row.fit === 'good' ? 'text-pass' : row.fit === 'possible' ? 'text-warn' : 'text-fail'}`}>{row.fit} · {row.score}</span>
            </div>
            <p className="mt-1 text-sm text-muted">{row.cost} · {row.lead}</p>
            <ProcessCost id={row.id} quantity={parseLooseNumber(quantity, 'Quantity')} />
            <p className="mt-2 text-sm">{row.why}</p>
          </article>
        ))}
      </div>
      )}
    </Page>
  )
}

function Field({ label, children, error, info }: { label: string; children: ReactNode; error?: string | null; info: Parameters<typeof InfoTip>[0] }) {
  return (
    <div className="block text-sm">
      <FieldLabel info={<InfoTip {...info} />}>{label}</FieldLabel>
      <div className="mt-1">{children}</div>
      {error ? <p className="mt-1 text-xs text-fail">{error}</p> : null}
    </div>
  )
}

function ProcessCost({ id, quantity }: { id: string; quantity: number }) {
  const rate = processEstimateSafe(id, quantity)
  if (!rate) return null
  return (
    <p className="mt-2 text-sm">
      Screening cost {money(rate.setup)} setup + {money(rate.each)} each = {money(rate.total)} ({money(rate.unit)} each).
      Typical tolerance ±{rate.rate.toleranceTightMm} to ±{rate.rate.toleranceLooseMm} mm.
      Finish {rate.rate.finishFineUm}–{rate.rate.finishCoarseUm} µm Ra.
      <span className="mt-1 block text-xs text-muted">{rate.rate.capability}</span>
    </p>
  )
}

function processEstimateSafe(id: string, quantity: number) {
  try {
    return processEstimate(id, quantity)
  } catch {
    return null
  }
}

function money(value: number): string {
  return value.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

function fieldError(raw: string, label: string, minimum: number, integer = false): string | null {
  try {
    const value = parseLooseNumber(raw, label)
    if (integer && !Number.isInteger(value)) return `${label} must be a whole number.`
    if (value < minimum) return `${label} must be at least ${minimum}.`
    return null
  } catch (caught) {
    return caught instanceof Error ? caught.message : `${label} is not a number.`
  }
}
