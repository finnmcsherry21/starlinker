import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { useDraft } from '@/hooks/useDraft'
import { formatSf } from '@/lib/format'
import { coilsForRate, compressionSpring, wireForRate } from '@/lib/springs'
import { attempt, read } from '@/modules/calculators/read'

const ALLOWABLES = [
  { id: '700', label: 'Music wire, illustrative static 700 MPa', value: '700 MPa' },
  { id: '500', label: 'Stainless wire, illustrative static 500 MPa', value: '500 MPa' },
  { id: 'custom', label: 'Custom allowable', value: '' },
]

const EXAMPLE: Record<string, string> = {
  wire: '2 mm',
  diameter: '16 mm',
  coils: '10',
  modulus: '79 GPa',
  force: '40 N',
  allowable: '700 MPa',
  preset: '700',
  sf: '1.5',
}

export function SpringCalc() {
  const { values, set, replace } = useDraft('spring', EXAMPLE)
  const result = useMemo(
    () =>
      attempt(() => {
        const modulus = read(values, 'modulus', 'pressure', 'Shear modulus')
        const mean = read(values, 'diameter', 'length', 'Mean diameter')
        const solve = values.solve ?? 'forward'
        const rateTarget = solve === 'forward' ? 0 : read({ ...values, targetRate: values.targetRate?.trim() ? values.targetRate : '5000 N/m' }, 'targetRate', 'stiffness', 'Target rate')
        const wire = solve === 'wire'
          ? wireForRate(modulus, mean, read(values, 'coils', 'dimensionless', 'Active coils'), rateTarget)
          : read(values, 'wire', 'length', 'Wire diameter')
        const coils = solve === 'coils'
          ? coilsForRate(modulus, wire, mean, rateTarget)
          : read(values, 'coils', 'dimensionless', 'Active coils')
        const spring = compressionSpring({
          shearModulus: modulus,
          wire,
          meanDiameter: mean,
          activeCoils: coils,
          force: values.force.trim() ? read(values, 'force', 'force', 'Force') : null,
          allowableShear: values.allowable.trim() ? read(values, 'allowable', 'pressure', 'Allowable shear') : null,
        })
        return { spring, wire, coils, solve, target: read(values, 'sf', 'dimensionless', 'Safety factor') }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="spring"
      kicker="Hardware"
      title="Compression spring"
      latex={String.raw`k=\dfrac{Gd^{4}}{8D^{3}N_{a}}`}
      assumptions={[
        'Round wire, constant mean diameter, compression only.',
        'Solid length assumes squared and ground ends: total coils = active coils + 2.',
        'The allowable shear presets are illustrative static numbers, not a fatigue allowable from a spring code.',
      ]}
      summary={result.ok ? `k ${formatSf(result.value.spring.rate)} N/m, C ${formatSf(result.value.spring.index)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            {result.value.solve === 'coils' ? <Quantity label="Solved active coils" value={result.value.coils} dimension="dimensionless" /> : null}
            {result.value.solve === 'wire' ? <Quantity label="Solved wire diameter" value={result.value.wire} dimension="length" /> : null}
            <Quantity label="Rate" value={result.value.spring.rate} dimension="stiffness" />
            <Quantity label="Spring index C" value={result.value.spring.index} dimension="dimensionless" />
            <Quantity label="Wahl factor" value={result.value.spring.wahl} dimension="dimensionless" />
            <Quantity label="Solid length" value={result.value.spring.solidLength} dimension="length" note={`${formatSf(result.value.spring.totalCoils)} total coils`} />
            {result.value.spring.deflection != null ? <Quantity label="Deflection at the force" value={result.value.spring.deflection} dimension="length" /> : null}
            {result.value.spring.stress != null ? <Quantity label="Corrected shear" value={result.value.spring.stress} dimension="pressure" /> : null}
            <SafetyBadge sf={result.value.spring.safetyFactor} target={result.value.target} label="on the static shear allowable" />
            {result.value.spring.index < 4 || result.value.spring.index > 12 ? (
              <Callout tone="warn">Spring index is outside the usual 4 to 12 range. The Wahl factor gets less trustworthy, and the spring is hard to coil.</Callout>
            ) : null}
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => replace(EXAMPLE)}>Reset example</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Rate, from the wire and the coils</option>
          <option value="coils">Active coils, from a target rate</option>
          <option value="wire">Wire diameter, from a target rate</option>
        </SelectField>
        {(values.solve ?? 'forward') !== 'forward' ? (
          <UnitField label="Target rate" dimension="stiffness" value={values.targetRate ?? '5000 N/m'} onChange={(value) => set('targetRate', value)} />
        ) : null}
        <UnitField label="Wire diameter" symbol="d" dimension="length" value={values.wire} onChange={(value) => set('wire', value)} />
        <UnitField label="Mean coil diameter" symbol="D" dimension="length" value={values.diameter} onChange={(value) => set('diameter', value)} hint="Centerline to centerline, not the outside diameter." />
        <UnitField label="Active coils" symbol="Na" dimension="dimensionless" value={values.coils} onChange={(value) => set('coils', value)} />
        <UnitField label="Shear modulus" symbol="G" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} hint="About 79 GPa for steel wire. Not the part-material E." />
        <UnitField label="Force" symbol="F" dimension="force" value={values.force} onChange={(value) => set('force', value)} hint="Blank skips the stress." />
        <SelectField label="Allowable preset" value={values.preset} onChange={(preset) => {
          const match = ALLOWABLES.find((entry) => entry.id === preset)
          replace({ ...values, preset, allowable: match?.value || values.allowable })
        }}>
          {ALLOWABLES.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.label}</option>
          ))}
        </SelectField>
        <UnitField label="Allowable shear" dimension="pressure" value={values.allowable} onChange={(value) => set('allowable', value)} />
        <UnitField label="Safety factor target" dimension="dimensionless" value={values.sf} onChange={(value) => set('sf', value)} />
      </div>
    </CalculatorShell>
  )
}
