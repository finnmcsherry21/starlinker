import { useState } from 'react'
import { Callout } from '@/components/Readout'
import { Button, Input } from '@/components/ui'
import { sig } from '@/lib/format'
import { convertExpression, evaluateExpression } from '@/lib/units'
import type { Unit } from 'mathjs'

function pretty(value: number | Unit): string {
  if (typeof value === 'number') return sig(value, 6)
  return value.format({ precision: 6 })
}

const EXAMPLES = [
  { label: 'in + mm', expression: '3 in + 2 mm', target: 'mm' },
  { label: 'psi to MPa', expression: '80 psi', target: 'MPa' },
  { label: 'torque', expression: '500 lbf * 36 in', target: 'N m' },
  { label: 'cylinder force', expression: '80 psi * pi * (1 in)^2', target: 'lbf' },
  { label: 'inconsistent', expression: '1 m + 1 kg', target: '' },
]

export function UnitsTab() {
  const [expression, setExpression] = useState('3 in + 2 mm')
  const [target, setTarget] = useState('mm')
  const [submitted, setSubmitted] = useState({ expression: '3 in + 2 mm', target: 'mm' })

  let body: { error: string } | { friendly: string | null; dimensions: string; si: string; shown: string; entered: string }
  try {
    const evaluated = evaluateExpression(submitted.expression)
    const entered = pretty(evaluated.value)
    const si = typeof evaluated.value === 'number' ? sig(evaluated.value, 6) : pretty(evaluated.value.toSI())
    const shown = submitted.target.trim()
      ? `${sig(convertExpression(submitted.expression, submitted.target.trim()), 6)} ${submitted.target.trim()}`
      : si
    body = {
      friendly: evaluated.friendly,
      dimensions: evaluated.dimensionText,
      si,
      shown,
      entered,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not evaluate that.'
    body = {
      error: /do not match/i.test(message)
        ? 'Those units are different dimensions, so they cannot be combined. Length cannot be added to mass.'
        : message,
    }
  }

  return (
    <section>
      <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">Check</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Units</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Type an expression with units. Incompatible dimensions are rejected before a number is shown. Torque and energy share dimensions, so a N·m result is labeled as both.
      </p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitted({ expression, target })
        }}
      >
        <label className="block text-sm font-medium" htmlFor="unit-expression">Expression</label>
        <Input
          id="unit-expression"
          value={expression}
          onChange={(event) => setExpression(event.target.value)}
          className="num h-11"
          spellCheck={false}
        />
        <label className="block text-sm font-medium" htmlFor="unit-target">Convert result to</label>
        <Input id="unit-target" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="mm, MPa, lbf, N m…" className="num" spellCheck={false} />
        <Button type="submit">Evaluate</Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example.label}
            type="button"
            className="rounded-full border border-line bg-panel px-3 py-1 text-sm"
            onClick={() => {
              setExpression(example.expression)
              setTarget(example.target)
              setSubmitted({ expression: example.expression, target: example.target })
            }}
          >
            {example.label}
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-lg border border-line bg-panel p-4">
        {'error' in body ? (
          <Callout tone="warn">{body.error}</Callout>
        ) : (
          <>
            <p className="text-[11px] tracking-wide text-muted uppercase">{body.friendly ?? 'Quantity'}</p>
            <p className="num mt-1 text-3xl">{body.shown}</p>
            <p className="num mt-2 text-sm text-muted">As entered: {body.entered}</p>
            <p className="num mt-1 text-sm text-muted">SI base: {body.si}</p>
            <p className="mt-1 text-sm text-muted">Dimensions: {body.dimensions}</p>
          </>
        )}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        Accepted examples: mm, in, N, lbf, MPa, psi, ksi, Msi, N m, lbf in, rpm, Hz, ppm/K. A temperature change is 50 K, 50 degC, or 90 degF. Hz in a rotational field means revolutions per second, not radians. Functions are limited to ordinary math: sqrt, abs, sin, log, and the like.
      </p>
    </section>
  )
}
