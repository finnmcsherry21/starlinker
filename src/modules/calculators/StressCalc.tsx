import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { MaterialField } from '@/components/MaterialField'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { SectionEditor } from '@/components/SectionEditor'
import { UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { materialById, yieldPa } from '@/data/materials'
import { useDraft } from '@/hooks/useDraft'
import { formatQuantity, formatSf } from '@/lib/format'
import { SECTION_FIELDS, sectionFromDraft } from '@/modules/calculators/sectionDraft'
import { transverseShear } from '@/lib/sections'
import { combinedStress, safetyFactor } from '@/lib/stress'
import { attempt, read } from '@/modules/calculators/read'

const EXAMPLE: Record<string, string> = {
  ...SECTION_FIELDS,
  shape: 'round',
  dia: '0.75 in',
  materialId: 'steel-1018-cd',
  axial: '0 lbf',
  momentX: '800 lbf in',
  momentY: '0 lbf in',
  torque: '600 lbf in',
  shear: '0 lbf',
  sf: '2',
}

export function StressCalc() {
  const { values, set, replace } = useDraft('stress', EXAMPLE)
  const result = useMemo(
    () =>
      attempt(() => {
        const section = sectionFromDraft(values)
        const material = materialById(values.materialId)
        if (!material) throw new Error('Pick a material.')
        const shear = transverseShear(section.shape)
        const stress = combinedStress({
          section,
          axial: read(values, 'axial', 'force', 'Axial force'),
          momentX: read(values, 'momentX', 'torque', 'Moment about x'),
          momentY: read(values, 'momentY', 'torque', 'Moment about y'),
          torque: read(values, 'torque', 'torque', 'Torque'),
          shear: read(values, 'shear', 'force', 'Transverse shear'),
          shearFactor: shear.factor,
        })
        return {
          section,
          material,
          stress,
          shearNote: shear.note,
          strength: yieldPa(material),
          target: read(values, 'sf', 'dimensionless', 'Safety factor'),
        }
      }),
    [values],
  )
  const summary = result.ok && result.value.stress.vonMises != null
    ? `von Mises ${formatQuantity(result.value.stress.vonMises, 'pressure').primary}, SF ${result.value.strength ? formatSf(safetyFactor(result.value.strength, result.value.stress.vonMises)) : 'n/a'}.`
    : ''

  return (
    <CalculatorShell
      calculatorId="stress"
      kicker="Structures"
      title="Combined stress"
      latex={String.raw`\sigma_{vm}=\sqrt{\sigma^{2}+3\tau^{2}}`}
      assumptions={[
        'Outer-fiber normal stress is the absolute axial stress plus the bending stress. Moments about both axes are added at a corner unless the section is round, where they combine as a vector.',
        'Torsion shear is included only when the section has a real torsion model. It is treated as if it occurs at the same fiber as the bending stress, which is conservative.',
        'Transverse shear is reported at the neutral axis and is not inside von Mises.',
      ]}
      summary={summary}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Axial stress" value={result.value.stress.axial} dimension="pressure" />
            <Quantity label="Bending stress" value={result.value.stress.bending} dimension="pressure" />
            <Quantity label="Extreme normal" value={result.value.stress.normalExtreme} dimension="pressure" />
            {result.value.stress.torsionShear != null ? (
              <Quantity label="Torsion shear" value={result.value.stress.torsionShear} dimension="pressure" note={result.value.section.torsion.model} />
            ) : null}
            {result.value.stress.transverseShear ? (
              <Quantity label="Transverse shear" value={result.value.stress.transverseShear} dimension="pressure" />
            ) : null}
            {result.value.stress.vonMises != null ? (
              <Quantity label="von Mises" value={result.value.stress.vonMises} dimension="pressure" />
            ) : null}
            <SafetyBadge
              sf={
                result.value.strength && result.value.stress.vonMises != null
                  ? safetyFactor(result.value.strength, result.value.stress.vonMises)
                  : null
              }
              target={result.value.target}
              label={result.value.strength ? `on ${result.value.material.name} yield` : 'no yield strength on file'}
            />
            {result.value.stress.warnings.map((warning) => (
              <Callout key={warning} tone="warn">{warning}</Callout>
            ))}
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
        <UnitField label="Axial force" symbol="P" dimension="force" value={values.axial} onChange={(value) => set('axial', value)} hint="Tension positive." />
        <UnitField label="Moment about x" symbol="Mx" dimension="torque" value={values.momentX} onChange={(value) => set('momentX', value)} />
        <UnitField label="Moment about y" symbol="My" dimension="torque" value={values.momentY} onChange={(value) => set('momentY', value)} />
        <UnitField label="Torque" symbol="T" dimension="torque" value={values.torque} onChange={(value) => set('torque', value)} />
        <UnitField label="Transverse shear" symbol="V" dimension="force" value={values.shear} onChange={(value) => set('shear', value)} />
        <UnitField label="Safety factor target" dimension="dimensionless" value={values.sf} onChange={(value) => set('sf', value)} />
      </div>
      <MaterialField value={values.materialId} onChange={(id) => set('materialId', id)} />
      <SectionEditor values={values} set={set} />
      {result.ok ? <p className="text-xs text-muted">{result.value.shearNote}</p> : null}
    </CalculatorShell>
  )
}
