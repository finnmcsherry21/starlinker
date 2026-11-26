import { fieldNote } from '@/data/fieldNotes'
import { useEffect, useMemo } from 'react'
import { BeamPlot } from '@/components/BeamPlot'
import { CalculatorShell } from '@/components/CalculatorShell'
import { MaterialField } from '@/components/MaterialField'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { SectionEditor } from '@/components/SectionEditor'
import { KnownSwitch } from '@/components/InfoTip'
import { SelectField, UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { materialById, youngPa, yieldPa } from '@/data/materials'
import { useDraft } from '@/hooks/useDraft'
import { BEAM_ASSUMPTIONS, BEAM_CASES, beamAnalysis, beamCase, beamLengthForDeflection, beamLoadForDeflection } from '@/lib/beams'
import { bendingStress, safetyFactor } from '@/lib/stress'
import { formatQuantity, formatSf } from '@/lib/format'
import { bendingAxis, SECTION_FIELDS, sectionFromDraft } from '@/modules/calculators/sectionDraft'
import { attempt, read } from '@/modules/calculators/read'
import { useApp } from '@/state/useApp'

const EXAMPLE: Record<string, string> = {
  ...SECTION_FIELDS,
  shape: 'extrusion',
  extrusionId: '8020-1010',
  case: 'cantilever-point',
  length: '20 in',
  load: '50 lbf',
  offset: '8 in',
  materialId: 'al-6063-t6',
  modulus: '',
  sf: '2',
  limit: '500',
}

export function BeamCalc() {
  const { route } = useApp()
  const { values, set, replace } = useDraft('beam', EXAMPLE)

  useEffect(() => {
    if (route.name !== 'calculators' || route.calc !== 'beam' || !route.params.case) return
    if (route.params.case !== values.case && beamCase(route.params.case)) set('case', route.params.case)
  }, [route, set, values.case])

  const spec = beamCase(values.case) ?? BEAM_CASES[0]
  const result = useMemo(
    () =>
      attempt(() => {
        const section = sectionFromDraft(values)
        const axis = bendingAxis(section, values.axis)
        let length = read(values, 'length', 'length', 'Length')
        let load = read(values, 'load', spec.load === 'force' ? 'force' : 'forcePerLength', 'Load')
        const offset = spec.id === 'simple-offset' ? read(values, 'offset', 'length', 'Load position') : undefined
        const material = materialById(values.materialId)
        if (!material) throw new Error('Pick a material.')
        const modulus = values['use:modulus'] !== 'no' && (values.modulus ?? '').trim() ? read(values, 'modulus', 'pressure', 'Modulus override') : youngPa(material)
        const solve = values.solve ?? 'forward'
        const rigidity = modulus * axis.inertia
        if (solve === 'load' || solve === 'length') {
          const target = read({ ...values, targetDeflection: values.targetDeflection?.trim() ? values.targetDeflection : '0.1 in' }, 'targetDeflection', 'length', 'Target deflection')
          const beam = { caseId: spec.id, length, load, offset, flexuralRigidity: rigidity }
          if (solve === 'load') load = beamLoadForDeflection(beam, target)
          else length = beamLengthForDeflection(beam, target)
        }
        const analysis = beamAnalysis({
          caseId: spec.id,
          length,
          load,
          offset,
          flexuralRigidity: rigidity,
        })
        const stress = bendingStress(analysis.momentMax, axis.fiber, axis.inertia)
        const strength = yieldPa(material)
        const target = read(values, 'sf', 'dimensionless', 'Stress safety factor')
        const limit = read(values, 'limit', 'dimensionless', 'Deflection limit')
        return { section, axis, length, load, analysis, stress, strength, target, limit, material, modulus, solve: values.solve ?? 'forward' }
      }),
    [spec, values],
  )

  const summary = result.ok
    ? `${spec.label}. δ ${formatQuantity(result.value.analysis.deflectionMax, 'length').primary}, σ ${formatQuantity(result.value.stress, 'pressure').primary}, yield SF ${result.value.strength ? formatSf(safetyFactor(result.value.strength, result.value.stress)) : 'n/a'}, deflection SF ${result.value.limit > 0 ? formatSf(result.value.length / result.value.limit / result.value.analysis.deflectionMax) : 'n/a'}.`
    : ''

  return (
    <CalculatorShell
      calculatorId="beam"
      kicker="Structures"
      title="Beam deflection and stress"
      latex={spec.latex}
      assumptions={[...BEAM_ASSUMPTIONS, 'Self-weight is not added. Put it in w if you need it: mass per length times g.']}
      summary={summary}
      inputs={values}
      results={
        result.ok ? (
          <>
            {result.value.solve === 'load' ? <Quantity label="Solved load" value={result.value.load} dimension={spec.load === 'force' ? 'force' : 'forcePerLength'} /> : null}
            {result.value.solve === 'length' ? <Quantity label="Solved span" value={result.value.length} dimension="length" /> : null}
            <Quantity label="Maximum deflection" value={result.value.analysis.deflectionMax} dimension="length" />
            <Quantity label="Maximum moment" value={result.value.analysis.momentMax} dimension="torque" />
            <Quantity label="Bending stress" value={result.value.stress} dimension="pressure" note={result.value.axis.name} />
            <Quantity label="Shear" value={result.value.analysis.shearMax} dimension="force" />
            <SafetyBadge
              sf={result.value.strength ? safetyFactor(result.value.strength, result.value.stress) : null}
              target={result.value.target}
              label={result.value.strength ? `on ${result.value.material.name} yield` : 'needs a yield strength'}
            />
            <SafetyBadge
              sf={result.value.limit > 0 ? result.value.length / result.value.limit / result.value.analysis.deflectionMax : null}
              target={1}
              label={`deflection against L/${formatSf(result.value.limit)}`}
            />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SelectField info={fieldNote("beamcalc.0")} label="Case" value={spec.id} onChange={(next) => {
          const incoming = beamCase(next)
          if (!incoming) return
          const patch: Record<string, string> = { ...values, case: next }
          if (incoming.load !== spec.load) patch.load = incoming.load === 'force' ? '50 lbf' : '2 lbf/in'
          replace(patch)
        }}>
          {BEAM_CASES.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.label}</option>
          ))}
        </SelectField>
        <Button variant="ghost" size="sm" onClick={() => replace(EXAMPLE)}>Reset example</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("beamcalc.1")} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Deflection and stress</option>
          <option value="load">Load, from a target deflection</option>
          <option value="length">Span, from a target deflection</option>
        </SelectField>
        {(values.solve ?? 'forward') !== 'forward' ? (
          <UnitField info={fieldNote("beamcalc.2")} label="Target deflection" dimension="length" value={values.targetDeflection ?? '0.1 in'} onChange={(value) => set('targetDeflection', value)} />
        ) : null}
        <UnitField info={fieldNote("beamcalc.3")} label="Span" symbol="L" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <UnitField info={fieldNote("beamcalc.4")}
          label={spec.load === 'force' ? 'Point load' : 'Uniform load'}
          symbol={spec.load === 'force' ? 'P' : 'w'}
          dimension={spec.load === 'force' ? 'force' : 'forcePerLength'}
          value={values.load}
          onChange={(value) => set('load', value)}
        />
        {spec.id === 'simple-offset' ? (
          <UnitField info={fieldNote("beamcalc.5")} label="Load from the left support" symbol="a" dimension="length" value={values.offset} onChange={(value) => set('offset', value)} />
        ) : null}
        <UnitField info={fieldNote("beamcalc.6")} label="Stress safety factor" dimension="dimensionless" value={values.sf} onChange={(value) => set('sf', value)} hint="Pass when yield / stress is at least this." />
        <UnitField info={fieldNote("beamcalc.7")} label="Deflection limit, L / n" symbol="n" dimension="dimensionless" value={values.limit} onChange={(value) => set('limit', value)} hint="500 means the beam must stay under L/500." />
      </div>
      <MaterialField info={fieldNote("beamcalc.8")} value={values.materialId} onChange={(id) => set('materialId', id)} />
      <KnownSwitch on={values['use:modulus'] !== 'no'} onChange={(on) => set('use:modulus', on ? 'yes' : 'no')}>
        <UnitField info={fieldNote("beamcalc.9")} label="Modulus override" dimension="pressure" value={values.modulus ?? ''} onChange={(value) => set('modulus', value)} optional disabled={values['use:modulus'] === 'no'} hint="Leave blank, or turn this off, to use the material modulus." />
        {values['use:modulus'] === 'no' ? <p className="text-xs text-muted">Modulus override: Not evaluated (input off).</p> : null}
      </KnownSwitch>
      <SelectField info={fieldNote("beamcalc.10")} label="Bending axis" value={values.axis || 'x'} onChange={(value) => set('axis', value)}>
        <option value="x">Ix, depth is the catalog or height direction</option>
        <option value="y">Iy, the other axis</option>
      </SelectField>
      <SectionEditor values={values} set={set} />
      {result.ok ? (
        <>
          {result.value.length / (2 * result.value.axis.fiber) < 10 ? (
            <Callout tone="warn">
              Span is under 10 times the depth. Shear deflection, which this Euler-Bernoulli model ignores, can be a large part of the motion on a short extrusion.
            </Callout>
          ) : null}
          {result.value.material.family === 'polymer' ? (
            <Callout>Polymer yield is a short-term number. A load left on overnight will creep past this stress check.</Callout>
          ) : null}
          <BeamPlot
            samples={result.value.analysis.samples}
            length={result.value.length}
            caseId={spec.id}
            loadAt={spec.id === 'simple-offset' ? readSafe(values.offset) : undefined}
          />
        </>
      ) : null}
    </CalculatorShell>
  )
}

function readSafe(value: string): number | undefined {
  try {
    return parseLength(value)
  } catch {
    return undefined
  }
}

function parseLength(value: string): number {
  return read({ length: value }, 'length', 'length', 'Length')
}
