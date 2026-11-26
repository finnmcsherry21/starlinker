import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { MaterialField } from '@/components/MaterialField'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { SectionEditor } from '@/components/SectionEditor'
import { KnownSwitch } from '@/components/InfoTip'
import { UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { materialById, yieldPa } from '@/data/materials'
import { useDraft } from '@/hooks/useDraft'
import { formatQuantity, formatSf } from '@/lib/format'
import { bendingStress, safetyFactor } from '@/lib/stress'
import { bendingAxis, massPerLength, SECTION_FIELDS, sectionFromDraft, sectionLatex } from '@/modules/calculators/sectionDraft'
import { attempt, read } from '@/modules/calculators/read'

const EXAMPLE: Record<string, string> = {
  ...SECTION_FIELDS,
  materialId: 'al-6061-t6',
  moment: '',
  sf: '2',
}

export function SectionCalc() {
  const { values, set, replace } = useDraft('section', EXAMPLE)
  const result = useMemo(
    () =>
      attempt(() => {
        const section = sectionFromDraft(values)
        const axis = bendingAxis(section, values.axis)
        const material = materialById(values.materialId)
        const moment = values['use:moment'] !== 'no' && values.moment.trim() ? read(values, 'moment', 'torque', 'Moment') : null
        const stress = moment == null ? null : bendingStress(moment, axis.fiber, axis.inertia)
        const strength = material ? yieldPa(material) : null
        const target = read(values, 'sf', 'dimensionless', 'Safety factor')
        const mass = material ? massPerLength(section, values.materialId) : null
        return { section, axis, moment, stress, strength, target, material, mass }
      }),
    [values],
  )
  const summary = result.ok
    ? `${result.value.section.label}. Ix ${formatQuantity(result.value.section.ix, 'secondMoment').primary}.`
    : ''

  return (
    <CalculatorShell
      calculatorId="section"
      kicker="Structures"
      title="Section properties"
      latex={sectionLatex(values.shape)}
      assumptions={[
        'Sharp corners. Real fillets and slot geometry are in the extrusion catalog rows, not in the drawn shapes.',
        'Rectangle torsion is Saint-Venant. I-beam torsion ignores warping. Extrusion torsion is only shown when the maker published Wt.',
        'Bending stress, if you enter a moment, is elastic and about the axis you pick.',
      ]}
      summary={summary}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Area" value={result.value.section.area} dimension="area" />
            <Quantity label="Ix" value={result.value.section.ix} dimension="secondMoment" />
            <Quantity label="Iy" value={result.value.section.iy} dimension="secondMoment" />
            <Quantity label="Sx" value={result.value.section.sx} dimension="sectionModulus" />
            <Quantity label="Sy" value={result.value.section.sy} dimension="sectionModulus" />
            <Quantity label="rx" value={result.value.section.rx} dimension="length" />
            {result.value.section.torsion.j != null ? (
              <Quantity label="Torsion constant J" value={result.value.section.torsion.j} dimension="secondMoment" note={result.value.section.torsion.model} />
            ) : (
              <Callout tone="warn">{result.value.section.torsion.warning}</Callout>
            )}
            {result.value.mass ? (
              <Quantity label="Mass per length" value={result.value.mass.value} dimension="linearDensity" note={result.value.mass.source} />
            ) : null}
            {result.value.stress != null ? (
              <>
                <Quantity label="Bending stress" value={result.value.stress} dimension="pressure" />
                <SafetyBadge
                  sf={result.value.strength ? safetyFactor(result.value.strength, result.value.stress) : null}
                  target={result.value.target}
                  label={result.value.strength ? `on ${result.value.material?.name} yield` : 'this material has no yield on file'}
                />
              </>
            ) : (
              <p className="text-sm text-muted">Enter a moment to check bending stress.</p>
            )}
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => replace(EXAMPLE)}>Reset example</Button>
      </div>
      <SectionEditor values={values} set={set} />
      <div className="grid gap-3 sm:grid-cols-2">
        <KnownSwitch on={values['use:moment'] !== 'no'} onChange={(on) => set('use:moment', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("sectioncalc.0")} label="Optional moment" symbol="M" dimension="torque" value={values.moment} onChange={(value) => set('moment', value)} optional disabled={values['use:moment'] === 'no'} hint="Blank, or the switch off, skips the stress check." />
          {values['use:moment'] === 'no' ? <p className="text-xs text-muted">Moment: Not evaluated (input off).</p> : null}
        </KnownSwitch>
        <UnitField info={fieldNote("sectioncalc.1")} label="Safety factor target" dimension="dimensionless" value={values.sf} onChange={(value) => set('sf', value)} />
      </div>
      <MaterialField info={fieldNote("sectioncalc.2")} value={values.materialId} onChange={(id) => set('materialId', id)} />
      {result.ok && result.value.stress != null ? (
        <p className="text-xs text-muted">
          Using {result.value.axis.name}. Section modulus {formatQuantity(result.value.axis.modulus, 'sectionModulus').primary}. Target {formatSf(result.value.target)}.
        </p>
      ) : null}
    </CalculatorShell>
  )
}
