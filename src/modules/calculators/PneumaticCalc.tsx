import { fieldNote } from '@/data/fieldNotes'
import { useEffect, useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { useDraft } from '@/hooks/useDraft'
import { formatQuantity } from '@/lib/format'
import { boreForExtendForce, extendForce, recommendBore, retractForce } from '@/lib/pneumatics'
import { safetyFactor } from '@/lib/stress'
import { attempt, read } from '@/modules/calculators/read'
import { useApp } from '@/state/useApp'

const EXAMPLE: Record<string, string> = {
  pressure: '80 psi',
  bore: '50 mm',
  rod: '20 mm',
  efficiency: '0.85',
  required: '150 lbf',
  side: 'extend',
  sf: '1.25',
}

export function PneumaticCalc() {
  const { route } = useApp()
  const { values, set, replace } = useDraft('pneumatic', EXAMPLE)
  useEffect(() => {
    const side = route.name === 'calculators' && route.calc === 'pneumatic' ? route.params.side : undefined
    if (side && side !== values.side && (side === 'extend' || side === 'retract')) set('side', side)
  }, [route, set, values.side])

  const result = useMemo(
    () =>
      attempt(() => {
        const pressure = read(values, 'pressure', 'pressure', 'Pressure')
        const efficiency = read(values, 'efficiency', 'dimensionless', 'Efficiency')
        const required = read(values, 'required', 'force', 'Required force')
        const bore = (values.solve ?? 'forward') === 'bore' ? boreForExtendForce(pressure, efficiency, required) : read(values, 'bore', 'length', 'Bore')
        const rod = read(values, 'rod', 'length', 'Rod')
        const target = read(values, 'sf', 'dimensionless', 'Safety factor')
        const extend = extendForce(pressure, bore, efficiency)
        const retract = retractForce(pressure, bore, rod, efficiency)
        const ideal = values.side === 'retract' ? retractForce(pressure, bore, rod, 1) : extendForce(pressure, bore, 1)
        const available = values.side === 'retract' ? retract : extend
        const recommendation = recommendBore({
          pressure,
          efficiency,
          required,
          safetyFactor: target,
          side: values.side === 'retract' ? 'retract' : 'extend',
        })
        return { extend, retract, ideal, available, required, target, recommendation, bore, solve: values.solve ?? 'forward' }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="pneumatic"
      kicker="Hardware"
      title="Pneumatic cylinder"
      latex={values.side === 'retract' ? String.raw`F=\eta P\dfrac{\pi}{4}(D^{2}-d^{2})` : String.raw`F=\eta P\dfrac{\pi D^{2}}{4}`}
      assumptions={[
        'Gauge pressure on one side, no exhaust back-pressure.',
        'Efficiency covers seal friction. 0.85 is a starting point. A catalog force at your pressure is better.',
        'The bore recommendation uses common ISO / round-body sizes and a typical small rod. Confirm the rod the catalog actually sells.',
      ]}
      summary={
        result.ok
          ? `${values.side} ${formatQuantity(result.value.available, 'force').primary}. ${result.value.recommendation ? `Next bore ${result.value.recommendation.boreMm} mm.` : 'No listed bore is large enough.'}`
          : ''
      }
      inputs={values}
      results={
        result.ok ? (
          <>
            {result.value.solve === 'bore' ? <Quantity label="Solved bore" value={result.value.bore} dimension="length" /> : null}
            <Quantity label="Extend force" value={result.value.extend} dimension="force" />
            <Quantity label="Retract force" value={result.value.retract} dimension="force" />
            <Quantity label="Ideal force, η = 1" value={result.value.ideal} dimension="force" note={values.side} />
            <SafetyBadge
              sf={safetyFactor(result.value.available, result.value.required)}
              target={result.value.target}
              label={`available ${values.side} force against the required load`}
            />
            {result.value.recommendation ? (
              <Callout>
                Smallest listed bore that clears the load times the safety factor on {values.side}: {result.value.recommendation.boreMm} mm bore, {result.value.recommendation.rodMm} mm typical rod, {formatQuantity(result.value.recommendation.force, 'force').primary}.
              </Callout>
            ) : (
              <Callout tone="warn">None of the listed bores through 200 mm clear that load. Split the load or raise the pressure.</Callout>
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
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("pneumaticcalc.0")} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Force, from the bore</option>
          <option value="bore">Bore, from the required extend force</option>
        </SelectField>
        <UnitField info={fieldNote("pneumaticcalc.1")} label="Pressure" symbol="P" dimension="pressure" value={values.pressure} onChange={(value) => set('pressure', value)} />
        <UnitField info={fieldNote("pneumaticcalc.2")} label="Bore" symbol="D" dimension="length" value={values.bore} onChange={(value) => set('bore', value)} />
        <UnitField info={fieldNote("pneumaticcalc.3")} label="Rod diameter" symbol="d" dimension="length" value={values.rod} onChange={(value) => set('rod', value)} />
        <UnitField info={fieldNote("pneumaticcalc.4")} label="Efficiency" symbol="η" dimension="dimensionless" value={values.efficiency} onChange={(value) => set('efficiency', value)} hint="0.85 or 85%." />
        <UnitField info={fieldNote("pneumaticcalc.5")} label="Required force" dimension="force" value={values.required} onChange={(value) => set('required', value)} />
        <UnitField info={fieldNote("pneumaticcalc.6")} label="Safety factor" dimension="dimensionless" value={values.sf} onChange={(value) => set('sf', value)} />
        <SelectField info={fieldNote("pneumaticcalc.7")} label="Stroke that must carry the load" value={values.side} onChange={(side) => set('side', side)}>
          <option value="extend">Extend</option>
          <option value="retract">Retract</option>
        </SelectField>
      </div>
    </CalculatorShell>
  )
}
