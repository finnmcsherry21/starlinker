import { fieldNote } from '@/data/fieldNotes'
import { useEffect, useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { MaterialField } from '@/components/MaterialField'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { equationById, EQUATIONS } from '@/data/equations'
import { materialById, yieldPa } from '@/data/materials'
import { useDraft } from '@/hooks/useDraft'
import { invertInput } from '@/lib/invert'
import { safetyFactor } from '@/lib/stress'
import { attempt, read } from '@/modules/calculators/read'
import { useApp } from '@/state/useApp'

const FIRST = EQUATIONS.find((equation) => equation.generic)

function defaultsFor(id: string): Record<string, string> {
  const equation = equationById(id)
  const next: Record<string, string> = { equationId: id, materialId: 'al-6061-t6', sf: '2' }
  for (const field of equation?.generic?.inputs ?? []) next[field.id] = field.defaultValue
  return next
}

export function EquationCalc() {
  const { route } = useApp()
  const initial = useMemo(
    () => (FIRST ? defaultsFor(FIRST.id) : { equationId: '', materialId: 'al-6061-t6', sf: '2' }),
    [],
  )
  const { values, set, replace } = useDraft('equation', initial)
  const requested = route.name === 'calculators' && route.calc === 'equation' ? route.params.id : undefined

  useEffect(() => {
    if (!requested || requested === values.equationId) return
    if (equationById(requested)?.generic) replace(defaultsFor(requested))
  }, [replace, requested, values.equationId])

  const equation = equationById(values.equationId) ?? FIRST
  const generic = equation?.generic
  const result = useMemo(
    () =>
      attempt(() => {
        if (!equation || !generic) throw new Error('This equation opens in its own calculator.')
        const inputs: Record<string, number> = {}
        for (const field of generic.inputs) inputs[field.id] = read(values, field.id, field.dimension, field.name)
        const solveFor = values.solveFor ?? 'forward'
        const primary = generic.outputs[0]
        if (solveFor !== 'forward' && primary) {
          const target = read(values, 'targetValue', primary.dimension, `Target ${primary.name}`)
          inputs[solveFor] = invertInput(generic.solve, inputs, solveFor, primary.id, target)
        }
        const outputs = generic.solve(inputs)
        const material = materialById(values.materialId)
        const target = read(values, 'sf', 'dimensionless', 'Safety factor')
        return { inputs, outputs, material, target, solveFor, note: generic.advise?.(inputs, outputs) ?? null }
      }),
    [equation, generic, values],
  )

  if (!equation || !generic) {
    return <Callout>Pick an equation from the reference. The ones with their own tool open there instead.</Callout>
  }

  const stress = generic.check ? result.ok ? result.value.outputs[generic.check.stressOutput] : null : null
  const strength = result.ok && result.value.material ? yieldPa(result.value.material) : null
  const capacity = strength == null || stress == null ? null : generic.check?.shear ? strength * 0.577 : strength

  return (
    <CalculatorShell
      calculatorId="equation"
      kicker={equation.topic}
      title={equation.title}
      latex={equation.latex}
      assumptions={equation.assumptions}
      summary={equation.title}
      inputs={{ ...values, equationId: equation.id }}
      results={
        result.ok ? (
          <>
            {result.value.solveFor !== 'forward' ? (
              <Quantity
                label={`Solved ${generic.inputs.find((field) => field.id === result.value.solveFor)?.name ?? 'input'}`}
                value={result.value.inputs[result.value.solveFor] ?? Number.NaN}
                dimension={generic.inputs.find((field) => field.id === result.value.solveFor)?.dimension ?? 'dimensionless'}
              />
            ) : null}
            {generic.outputs.map((output) => (
              <Quantity key={output.id} label={output.name} value={result.value.outputs[output.id] ?? Number.NaN} dimension={output.dimension} note={output.symbol} />
            ))}
            {generic.check ? (
              <SafetyBadge
                sf={capacity != null && stress != null ? safetyFactor(capacity, stress) : null}
                target={result.value.target}
                label={generic.check.label}
              />
            ) : (
              <p className="text-sm text-muted">Definitional relation. There is no safety factor on this one.</p>
            )}
            {result.value.note ? <Callout>{result.value.note}</Callout> : null}
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("equationcalc.0")} label="Solve for" value={values.solveFor ?? 'forward'} onChange={(value) => set('solveFor', value)}>
          <option value="forward">{generic.outputs[0]?.name ?? 'Result'}</option>
          {generic.inputs.map((field) => (
            <option key={field.id} value={field.id}>{field.name}</option>
          ))}
        </SelectField>
        {(values.solveFor ?? 'forward') !== 'forward' && generic.outputs[0] ? (
          <UnitField info={fieldNote(`eq.${equation.id}.target`)} label={`Target ${generic.outputs[0].name}`} dimension={generic.outputs[0].dimension} value={values.targetValue ?? ''} onChange={(value) => set('targetValue', value)} />
        ) : null}
        {generic.inputs.map((field) => (
          <UnitField info={fieldNote(`eq.${equation.id}.${field.id}`)}
            key={field.id}
            label={field.name}
            symbol={field.symbol}
            dimension={field.dimension}
            value={values[field.id] ?? field.defaultValue}
            onChange={(value) => set(field.id, value)}
          />
        ))}
        {generic.check ? (
          <>
            <div className="sm:col-span-2">
              <MaterialField info={fieldNote("equationcalc.1")} value={values.materialId} onChange={(id) => set('materialId', id)} />
            </div>
            <UnitField info={fieldNote("equationcalc.2")} label="Safety factor target" dimension="dimensionless" value={values.sf ?? '2'} onChange={(value) => set('sf', value)} />
          </>
        ) : null}
      </div>
    </CalculatorShell>
  )
}
