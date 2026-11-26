import { fieldNote } from '@/data/fieldNotes'
import { useEffect, useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { MaterialField } from '@/components/MaterialField'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { KnownSwitch } from '@/components/InfoTip'
import { SelectField, UnitField } from '@/components/UnitField'
import { Segmented, Button } from '@/components/ui'
import { materialById, yieldPa, youngPa } from '@/data/materials'
import { useDraft } from '@/hooks/useDraft'
import { formatSf } from '@/lib/format'
import { safetyFactor } from '@/lib/stress'
import { constrainedStress, freeExpansion, lengthForExpansion, temperatureForExpansion, tiedBars } from '@/lib/thermal'
import { attempt, read } from '@/modules/calculators/read'
import { useApp } from '@/state/useApp'

const EXAMPLE: Record<string, string> = {
  mode: 'pair',
  length: '400 mm',
  delta: '25 K',
  material1: 'al-6061-t6',
  material2: 'steel-a36',
  area1: '200 mm^2',
  area2: '200 mm^2',
  sf: '2',
}

export function ThermalCalc() {
  const { route } = useApp()
  const { values, set, replace } = useDraft('thermal', EXAMPLE)
  useEffect(() => {
    const mode = route.name === 'calculators' && route.calc === 'thermal' ? route.params.mode : undefined
    if (mode && mode !== values.mode && ['free', 'constrained', 'pair'].includes(mode)) set('mode', mode)
  }, [route, set, values.mode])

  const result = useMemo(
    () =>
      attempt(() => {
        const first = materialById(values.material1)
        const second = materialById(values.material2)
        if (!first) throw new Error('Pick the first material.')
        let length = read(values, 'length', 'length', 'Length')
        let delta = read(values, 'delta', 'deltaTemp', 'Temperature change')
        const target = read(values, 'sf', 'dimensionless', 'Safety factor')
        const solve = values.solve ?? 'forward'
        if (values.mode === 'free' && solve === 'delta') {
          delta = temperatureForExpansion(first.ctePerK, length, read({ ...values, targetGrowth: values.targetGrowth?.trim() ? values.targetGrowth : '0.2 mm' }, 'targetGrowth', 'length', 'Target growth'))
        }
        if (values.mode === 'free' && solve === 'length') {
          length = lengthForExpansion(first.ctePerK, delta, read({ ...values, targetGrowth: values.targetGrowth?.trim() ? values.targetGrowth : '0.2 mm' }, 'targetGrowth', 'length', 'Target growth'))
        }
        if (values.mode === 'constrained' && solve === 'delta') {
          const stress = read({ ...values, targetStress: values.targetStress?.trim() ? values.targetStress : '50 MPa' }, 'targetStress', 'pressure', 'Target stress')
          delta = -stress / (youngPa(first) * first.ctePerK)
        }
        if (values.mode === 'free') {
          return { mode: 'free' as const, first, delta: freeExpansion(first.ctePerK, length, delta), length, temperature: delta, solve, target }
        }
        if (values.mode === 'constrained') {
          const stress = constrainedStress(youngPa(first), first.ctePerK, delta)
          const area = values['use:area'] !== 'no' && values.area1.trim() ? read(values, 'area1', 'area', 'Area') : null
          return { mode: 'constrained' as const, first, stress, force: area == null ? null : stress * area, temperature: delta, solve, target }
        }
        if (!second) throw new Error('Pick the second material.')
        const tied = tiedBars({
          length,
          deltaT: delta,
          alpha1: first.ctePerK,
          alpha2: second.ctePerK,
          area1: read(values, 'area1', 'area', 'Area 1'),
          area2: read(values, 'area2', 'area', 'Area 2'),
          modulus1: youngPa(first),
          modulus2: youngPa(second),
        })
        return { mode: 'pair' as const, first, second, tied, solve, target }
      }),
    [values],
  )

  const latex =
    values.mode === 'constrained'
      ? String.raw`\sigma=E\alpha\Delta T`
      : values.mode === 'pair'
        ? String.raw`\delta=(\alpha_2-\alpha_1)L\Delta T`
        : String.raw`\delta=\alpha L\Delta T`

  return (
    <CalculatorShell
      calculatorId="thermal"
      kicker="Structures"
      title="Thermal growth"
      latex={latex}
      assumptions={[
        'CTE is the room-temperature linear value in the materials table. It is not constant up to a cure cycle or down to a cold test.',
        'Constrained stress assumes the supports do not move at all. A steel frame holding an aluminum rail is the two-material case, not this one.',
        'Tied bars are equal length, axial only, uniform temperature, and stress-free before the change.',
      ]}
      summary={result.ok ? `Thermal case ${result.value.mode}.` : ''}
      inputs={values}
      results={<ThermalResults result={result} />}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented info={fieldNote("thermalcalc.0")}
          label="Thermal case"
          value={values.mode}
          onChange={(mode) => set('mode', mode)}
          options={[
            { value: 'free', label: 'Free' },
            { value: 'constrained', label: 'Locked' },
            { value: 'pair', label: 'Two materials' },
          ]}
        />
        <Button variant="ghost" size="sm" onClick={() => replace(EXAMPLE)}>Reset example</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("thermalcalc.1")} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Growth or stress</option>
          <option value="delta">Temperature change</option>
          <option value="length">Length, from a target growth</option>
        </SelectField>
        {(values.solve ?? 'forward') === 'length' || ((values.solve ?? 'forward') === 'delta' && values.mode === 'free') ? (
          <UnitField info={fieldNote("thermalcalc.2")} label="Target growth" dimension="length" value={values.targetGrowth ?? '0.2 mm'} onChange={(value) => set('targetGrowth', value)} />
        ) : null}
        {(values.solve ?? 'forward') === 'delta' && values.mode === 'constrained' ? (
          <UnitField info={fieldNote("thermalcalc.3")} label="Target stress" dimension="pressure" value={values.targetStress ?? '50 MPa'} onChange={(value) => set('targetStress', value)} hint="Positive is tension. Heating a locked bar needs a negative stress." signed />
        ) : null}
        <UnitField info={fieldNote("thermalcalc.4")} label="Length" symbol="L" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <UnitField info={fieldNote("thermalcalc.5")} label="Temperature change" symbol="ΔT" dimension="deltaTemp" value={values.delta} onChange={(value) => set('delta', value)} hint="50 K and 50 degC are the same change. 90 degF is 50 K." />
        <UnitField info={fieldNote("thermalcalc.6")} label="Safety factor target" dimension="dimensionless" value={values.sf} onChange={(value) => set('sf', value)} />
      </div>
      <MaterialField info={fieldNote("thermalcalc.7")} label={values.mode === 'pair' ? 'Material 1' : 'Material'} value={values.material1} onChange={(id) => set('material1', id)} />
      {values.mode !== 'free' ? (
        values.mode === 'pair' ? (
          <UnitField info={fieldNote("thermalcalc.8")} label="Area 1" dimension="area" value={values.area1} onChange={(value) => set('area1', value)} />
        ) : (
          <KnownSwitch on={values['use:area'] !== 'no'} onChange={(on) => set('use:area', on ? 'yes' : 'no')}>
            <UnitField info={fieldNote("thermalcalc.8")} label="Area, optional" dimension="area" value={values.area1} onChange={(value) => set('area1', value)} optional disabled={values['use:area'] === 'no'} hint="Needed for force. Blank, or the switch off, skips the force." />
            {values['use:area'] === 'no' ? <p className="text-xs text-muted">Area: Not evaluated (input off).</p> : null}
          </KnownSwitch>
        )
      ) : null}
      {values.mode === 'pair' ? (
        <>
          <MaterialField info={fieldNote("thermalcalc.9")} label="Material 2" value={values.material2} onChange={(id) => set('material2', id)} />
          <UnitField info={fieldNote("thermalcalc.10")} label="Area 2" dimension="area" value={values.area2} onChange={(value) => set('area2', value)} />
        </>
      ) : null}
    </CalculatorShell>
  )
}

function ThermalResults({
  result,
}: {
  result: ReturnType<typeof attempt<ThermalValue>>
}) {
  if (!result.ok) return <Callout tone="warn">{result.error}</Callout>
  const value = result.value
  if (value.mode === 'free') {
    return (
      <>
        {value.solve === 'delta' ? <Quantity label="Solved temperature change" value={value.temperature} dimension="deltaTemp" /> : null}
        {value.solve === 'length' ? <Quantity label="Solved length" value={value.length} dimension="length" /> : null}
        <Quantity label="Free growth" value={value.delta} dimension="length" />
      </>
    )
  }
  if (value.mode === 'constrained') {
    const strength = yieldPa(value.first)
    return (
      <>
        <Quantity label={value.stress < 0 ? 'Compressive stress' : 'Tensile stress'} value={Math.abs(value.stress)} dimension="pressure" />
        {value.force != null ? <Quantity label="Force in the bar" value={Math.abs(value.force)} dimension="force" /> : null}
        <SafetyBadge
          sf={strength ? safetyFactor(strength, value.stress) : null}
          target={value.target}
          label={`on ${value.first.name} yield`}
        />
        <Callout>Heating a locked bar puts it in compression. The sign is handled before the safety factor.</Callout>
      </>
    )
  }
  const s1 = yieldPa(value.first)
  const s2 = yieldPa(value.second)
  const sf1 = s1 ? safetyFactor(s1, value.tied.stress1) : null
  const sf2 = s2 ? safetyFactor(s2, value.tied.stress2) : null
  const worst = sf1 == null ? sf2 : sf2 == null ? sf1 : Math.min(sf1, sf2)
  return (
    <>
      <Quantity label="Free mismatch" value={value.tied.mismatch} dimension="length" note="Material 2 minus material 1" />
      <Quantity label="Tie force" value={Math.abs(value.tied.force)} dimension="force" note={value.tied.force >= 0 ? 'Tension in 1, compression in 2' : 'Compression in 1, tension in 2'} />
      <Quantity label={`${value.first.name} stress`} value={Math.abs(value.tied.stress1)} dimension="pressure" />
      <Quantity label={`${value.second.name} stress`} value={Math.abs(value.tied.stress2)} dimension="pressure" />
      <SafetyBadge sf={worst} target={value.target} label="on the lower of the two yields" />
      <p className="text-xs text-muted">
        {value.first.name} {sf1 == null ? 'has no yield' : `SF ${formatSf(sf1)}`}. {value.second.name}{' '}
        {sf2 == null ? 'has no yield' : `SF ${formatSf(sf2)}`}. The softer member takes most of the mismatch.
      </p>
    </>
  )
}

type ThermalValue =
  | { mode: 'free'; first: NonNullable<ReturnType<typeof materialById>>; delta: number; length: number; temperature: number; solve: string; target: number }
  | { mode: 'constrained'; first: NonNullable<ReturnType<typeof materialById>>; stress: number; force: number | null; temperature: number; solve: string; target: number }
  | { mode: 'pair'; first: NonNullable<ReturnType<typeof materialById>>; second: NonNullable<ReturnType<typeof materialById>>; tied: ReturnType<typeof tiedBars>; solve: string; target: number }
