import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { MaterialField } from '@/components/MaterialField'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { SectionEditor } from '@/components/SectionEditor'
import { KnownSwitch } from '@/components/InfoTip'
import { SelectField, UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { materialById, yieldPa, youngPa } from '@/data/materials'
import { useDraft } from '@/hooks/useDraft'
import { columnBuckling, END_CONDITIONS, lengthForCriticalLoad } from '@/lib/buckling'
import { formatSf } from '@/lib/format'
import { SECTION_FIELDS, sectionFromDraft } from '@/modules/calculators/sectionDraft'
import { attempt, read } from '@/modules/calculators/read'

const EXAMPLE: Record<string, string> = {
  ...SECTION_FIELDS,
  shape: 'round',
  dia: '0.5 in',
  materialId: 'steel-1018-cd',
  length: '24 in',
  load: '500 lbf',
  ends: 'pinned',
  k: '1',
  axis: 'weak',
  modulus: '',
  sf: '3',
}

export function BucklingCalc() {
  const { values, set, replace } = useDraft('buckling', EXAMPLE)
  const result = useMemo(
    () =>
      attempt(() => {
        const section = sectionFromDraft(values)
        const material = materialById(values.materialId)
        if (!material) throw new Error('Pick a material.')
        const modulus = values['use:modulus'] !== 'no' && values.modulus.trim() ? read(values, 'modulus', 'pressure', 'Modulus') : youngPa(material)
        const inertia =
          values.axis === 'x' ? section.ix : values.axis === 'y' ? section.iy : Math.min(section.ix, section.iy)
        const ends = END_CONDITIONS.find((entry) => entry.id === values.ends)
        const k = values.ends === 'custom' || !ends ? read(values, 'k', 'dimensionless', 'K') : ends.k
        const applied = read(values, 'load', 'force', 'Applied load')
        const guess = read(values, 'length', 'length', 'Length')
        const length = (values.solve ?? 'forward') === 'length'
          ? lengthForCriticalLoad({
              modulus,
              inertia,
              area: section.area,
              kFactor: k,
              yieldStrength: yieldPa(material),
            }, applied, guess)
          : guess
        const column = columnBuckling({
          modulus,
          inertia,
          area: section.area,
          length,
          kFactor: k,
          yieldStrength: yieldPa(material),
          applied,
        })
        return { section, material, column, length, solve: values.solve ?? 'forward', target: read(values, 'sf', 'dimensionless', 'Safety factor'), k }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="buckling"
      kicker="Structures"
      title="Column buckling"
      latex={String.raw`P_{cr}=\dfrac{\pi^{2}EI}{(KL)^{2}}`}
      assumptions={[
        'Concentric load on a straight column. Eccentricity, crookedness, and local crippling of a thin extrusion are not in this number.',
        'Euler governs when the slenderness is above π√(2E/Sy). Below that, the Johnson parabola is used so the critical stress cannot sit above yield.',
        'The default axis is the weak one. Columns buckle about the smaller I unless a guide stops them.',
      ]}
      summary={result.ok ? `${result.value.column.governing} column, SF ${formatSf(result.value.column.safetyFactor)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            {result.value.solve === 'length' ? <Quantity label="Solved length" value={result.value.length} dimension="length" /> : null}
            <Quantity label="Critical load" value={result.value.column.criticalLoad} dimension="force" note={result.value.column.governing} />
            <Quantity label="Critical stress" value={result.value.column.criticalStress} dimension="pressure" />
            <Quantity label="Euler load" value={result.value.column.eulerLoad} dimension="force" />
            <Quantity label="Slenderness KL/r" value={result.value.column.slenderness} dimension="dimensionless" />
            {result.value.column.transition != null ? (
              <Quantity label="Euler / Johnson transition" value={result.value.column.transition} dimension="dimensionless" />
            ) : null}
            <SafetyBadge sf={result.value.column.safetyFactor} target={result.value.target} label="on the governing critical load" />
            {result.value.material.yieldMPa == null ? (
              <Callout tone="warn">No yield strength, so Johnson is unavailable and Euler is shown even if the column is short.</Callout>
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
        <SelectField info={fieldNote("bucklingcalc.0")} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Critical load, from the length</option>
          <option value="length">Length, from the applied load</option>
        </SelectField>
        <UnitField info={fieldNote("bucklingcalc.1")} label="Length" symbol="L" dimension="length" value={values.length} onChange={(value) => set('length', value)} hint="Starting guess when solving for the length." />
        <UnitField info={fieldNote("bucklingcalc.2")} label="Applied load" symbol="P" dimension="force" value={values.load} onChange={(value) => set('load', value)} />
        <SelectField info={fieldNote("bucklingcalc.3")} label="Ends" value={values.ends} onChange={(value) => set('ends', value)}>
          {END_CONDITIONS.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.label} · K = {entry.k}</option>
          ))}
          <option value="custom">Custom K</option>
        </SelectField>
        <UnitField info={fieldNote("bucklingcalc.4")} label="K factor" dimension="dimensionless" value={values.k} onChange={(value) => set('k', value)} hint="Used when ends are custom. Otherwise the listed K is used." />
        <SelectField info={fieldNote("bucklingcalc.5")} label="Axis" value={values.axis} onChange={(value) => set('axis', value)}>
          <option value="weak">Weak axis, minimum I</option>
          <option value="x">Ix</option>
          <option value="y">Iy</option>
        </SelectField>
        <UnitField info={fieldNote("bucklingcalc.6")} label="Safety factor target" dimension="dimensionless" value={values.sf} onChange={(value) => set('sf', value)} hint="Columns are sensitive. 3 is a sane start." />
      </div>
      <MaterialField info={fieldNote("bucklingcalc.7")} value={values.materialId} onChange={(id) => set('materialId', id)} />
      <KnownSwitch on={values['use:modulus'] !== 'no'} onChange={(on) => set('use:modulus', on ? 'yes' : 'no')}>
        <UnitField info={fieldNote("bucklingcalc.8")} label="Modulus override" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} optional disabled={values['use:modulus'] === 'no'} hint="Blank, or the switch off, uses the material." />
        {values['use:modulus'] === 'no' ? <p className="text-xs text-muted">Modulus override: Not evaluated (input off).</p> : null}
      </KnownSwitch>
      <SectionEditor values={values} set={set} />
      {result.ok ? <p className="text-xs text-muted">{END_CONDITIONS.find((entry) => entry.id === values.ends)?.note}</p> : null}
    </CalculatorShell>
  )
}
