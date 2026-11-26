import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Callout, LimitBadge, Quantity, limitTone } from '@/components/Readout'
import { KnownSwitch } from '@/components/InfoTip'
import { SelectField, UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { useDraft } from '@/hooks/useDraft'
import { generalToleranceMm, isoFit, type ItGrade, type ShaftLetter } from '@/lib/machine/fits'
import { assemblyTemperatures, interferenceForPressure, pressFit } from '@/lib/machine/pressfit'
import { attempt, read } from '@/modules/calculators/read'

const FITS: Record<string, string> = {
  nominal: '25 mm',
  hole: '7',
  letter: 'g',
  shaft: '6',
  need: 'any',
  length: '50 mm',
  klass: 'm',
}

function FitLine({ label, upper, lower }: { label: string; upper: number; lower: number }) {
  return (
    <p className="border-b border-line py-2.5 text-sm">
      {label} <span className="num">{upper.toFixed(3)} / {lower.toFixed(3)} mm</span>
    </p>
  )
}

const PRESETS: { label: string; hole: string; letter: string; shaft: string }[] = [
  { label: 'H7/g6', hole: '7', letter: 'g', shaft: '6' },
  { label: 'H7/h6', hole: '7', letter: 'h', shaft: '6' },
  { label: 'H7/k6', hole: '7', letter: 'k', shaft: '6' },
  { label: 'H7/p6', hole: '7', letter: 'p', shaft: '6' },
  { label: 'H8/f7', hole: '8', letter: 'f', shaft: '7' },
]

export function FitsCalc() {
  const { values, set } = useDraft('fits', FITS)
  const result = useMemo(
    () =>
      attempt(() => {
        const nominal = read(values, 'nominal', 'length', 'Nominal') * 1000
        const hole = Number(values.hole) as ItGrade
        const shaft = Number(values.shaft) as ItGrade
        const letter = values.letter as ShaftLetter
        const fit = isoFit(nominal, hole, letter, shaft)
        const general = generalToleranceMm(read(values, 'length', 'length', 'General length') * 1000, values.klass as 'f' | 'm' | 'c')
        return { fit, general }
      }),
    [values],
  )
  const summary = result.ok ? `${result.value.fit.kind}, min clearance ${(result.value.fit.minClearanceMm * 1000).toFixed(3)} µm scale mm` : ''

  return (
    <CalculatorShell
      calculatorId="fits"
      kicker="Fits"
      title="ISO fits"
      latex="H7/g6"
      assumptions={[
        'Hole basis only. The hole letter is H, so its lower deviation is zero.',
        'Shaft letters are f, g, h, k, and p, in the ISO 286 rounded table through 500 mm.',
        'k uses the positive lower deviation only for grades 6 and 7. Grade 8 and 9 use zero.',
        'ISO 2768 here is the linear table only, not radii or angles.',
      ]}
      summary={summary}
      inputs={values}
      results={
        result.ok ? (
          <>
            <FitLine label="Hole" upper={result.value.fit.hole.upperMm} lower={result.value.fit.hole.lowerMm} />
            <FitLine label="Shaft" upper={result.value.fit.shaft.upperMm} lower={result.value.fit.shaft.lowerMm} />
            <p className="border-b border-line py-2.5 text-sm">Minimum clearance <span className="num">{result.value.fit.minClearanceMm.toFixed(3)} mm</span></p>
            <p className="border-b border-line py-2.5 text-sm">Maximum clearance <span className="num">{result.value.fit.maxClearanceMm.toFixed(3)} mm</span></p>
            <LimitBadge
              tone={values.need === 'any' || values.need === result.value.fit.kind ? 'pass' : 'fail'}
              word={result.value.fit.kind}
              detail={values.need === 'any' ? 'No required class. The kind is reported only.' : `Required class is ${values.need}.`}
            />
            <p className="text-sm text-muted">ISO 2768-{values.klass} on {values.length} is ±{result.value.general} mm.</p>
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <Button key={preset.label} variant="secondary" onClick={() => { set('hole', preset.hole); set('letter', preset.letter); set('shaft', preset.shaft) }}>
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("fitcalcs.0")} label="Nominal" dimension="length" value={values.nominal} onChange={(value) => set('nominal', value)} />
        <SelectField info={fieldNote("fitcalcs.1")} label="Hole grade" value={values.hole} onChange={(value) => set('hole', value)}>
          <option value="6">H6</option>
          <option value="7">H7</option>
          <option value="8">H8</option>
          <option value="9">H9</option>
        </SelectField>
        <SelectField info={fieldNote("fitcalcs.2")} label="Shaft letter" value={values.letter} onChange={(value) => set('letter', value)}>
          <option value="f">f</option>
          <option value="g">g</option>
          <option value="h">h</option>
          <option value="k">k</option>
          <option value="p">p</option>
        </SelectField>
        <SelectField info={fieldNote("fitcalcs.3")} label="Shaft grade" value={values.shaft} onChange={(value) => set('shaft', value)}>
          <option value="6">6</option>
          <option value="7">7</option>
          <option value="8">8</option>
          <option value="9">9</option>
        </SelectField>
        <SelectField info={fieldNote("fitcalcs.4")} label="Required class" value={values.need} onChange={(value) => set('need', value)}>
          <option value="any">Report the class</option>
          <option value="clearance">Must be clearance</option>
          <option value="transition">Must be transition</option>
          <option value="interference">Must be interference</option>
        </SelectField>
        <UnitField info={fieldNote("fitcalcs.5")} label="Length for ISO 2768" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <SelectField info={fieldNote("fitcalcs.6")} label="General class" value={values.klass} onChange={(value) => set('klass', value)}>
          <option value="f">Fine</option>
          <option value="m">Medium</option>
          <option value="c">Coarse</option>
        </SelectField>
      </div>
    </CalculatorShell>
  )
}

const PRESS: Record<string, string> = {
  solve: 'pressure',
  diameter: '50 mm',
  hub: '100 mm',
  bore: '0 mm',
  interference: '0.05 mm',
  length: '40 mm',
  modulus: '200 GPa',
  poisson: '0.3',
  friction: '0.15',
  pressure: '75 MPa',
  yield: '250 MPa',
  factor: '1.5',
  alpha: '23.6 ppm/K',
  clearance: '0.01 mm',
}

export function PressCalc() {
  const { values, set } = useDraft('press', PRESS)
  const result = useMemo(
    () =>
      attempt(() => {
        const modulus = read(values, 'modulus', 'pressure', 'Modulus')
        const poisson = read(values, 'poisson', 'dimensionless', 'Poisson')
        const shared = {
          diameter: read(values, 'diameter', 'length', 'Diameter'),
          hubOuter: read(values, 'hub', 'length', 'Hub outer'),
          shaftInner: read(values, 'bore', 'length', 'Shaft bore'),
          modulusShaft: values['use:shaftModulus'] !== 'no' && values.shaftModulus?.trim() ? read(values, 'shaftModulus', 'pressure', 'Shaft modulus') : modulus,
          modulusHub: values['use:hubModulus'] !== 'no' && values.hubModulus?.trim() ? read(values, 'hubModulus', 'pressure', 'Hub modulus') : modulus,
          poissonShaft: values['use:shaftPoisson'] !== 'no' && values.shaftPoisson?.trim() ? read(values, 'shaftPoisson', 'dimensionless', 'Shaft Poisson') : poisson,
          poissonHub: values['use:hubPoisson'] !== 'no' && values.hubPoisson?.trim() ? read(values, 'hubPoisson', 'dimensionless', 'Hub Poisson') : poisson,
        }
        const interference = values.solve === 'interference'
          ? interferenceForPressure({ ...shared, pressure: read(values, 'pressure', 'pressure', 'Pressure') })
          : read(values, 'interference', 'length', 'Interference')
        const fit = pressFit({
          ...shared,
          interference,
          length: read(values, 'length', 'length', 'Length'),
          friction: read(values, 'friction', 'dimensionless', 'Friction'),
        })
        const hubAlpha = read(values, 'alpha', 'cte', 'Hub expansion')
        const temperatures = assemblyTemperatures({
          diameter: shared.diameter,
          interference,
          hubAlpha,
          shaftAlpha: values['use:shaftAlpha'] !== 'no' && values.shaftAlpha?.trim() ? read(values, 'shaftAlpha', 'cte', 'Shaft expansion') : hubAlpha,
          clearance: read(values, 'clearance', 'length', 'Assembly clearance'),
        })
        const factor = read(values, 'yield', 'pressure', 'Hub yield') / fit.hubHoop
        const target = read(values, 'factor', 'dimensionless', 'Hoop factor')
        return { fit, interference, temperatures, factor, target }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="press"
      kicker="Fits"
      title="Press fit"
      latex="\delta = p d (c_o + c_i)"
      assumptions={[
        'Blank hub or shaft modulus and Poisson use the shared values. A solid shaft has a zero bore.',
        'Torque and axial capacity use one friction coefficient on the interface pressure.',
        'Assembly clearance can be opened by heating the hub or by cooling the shaft. The two rises are each enough on their own.',
        'Pass is hub-bore hoop against yield, at the factor you set. Default 1.5.',
      ]}
      summary={result.ok ? `Pressure ${(result.value.fit.pressure / 1e6).toFixed(2)} MPa. Hoop factor ${result.value.factor.toFixed(2)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Diametral interference" value={result.value.interference} dimension="length" />
            <Quantity label="Contact pressure" value={result.value.fit.pressure} dimension="pressure" />
            <Quantity label="Hub hoop at the bore" value={result.value.fit.hubHoop} dimension="pressure" />
            <Quantity label="Hub radial at the bore" value={result.value.fit.hubRadial} dimension="pressure" />
            <Quantity label="Shaft hoop at the bore" value={result.value.fit.shaftHoop} dimension="pressure" />
            <Quantity label="Shaft radial at the interface" value={result.value.fit.shaftRadial} dimension="pressure" />
            <Quantity label="Torque capacity" value={result.value.fit.torque} dimension="torque" />
            <Quantity label="Axial capacity" value={result.value.fit.axial} dimension="force" />
            <Quantity label="Hub temperature rise" value={result.value.temperatures.hubHeat} dimension="deltaTemp" note="Enough on its own if the shaft stays cold." />
            <Quantity label="Shaft temperature drop" value={result.value.temperatures.shaftCool} dimension="deltaTemp" note="Enough on its own if the hub stays cold." />
            <LimitBadge
              tone={limitTone(result.value.factor, result.value.target)}
              word="Hub hoop"
              detail={`Yield / hoop against ${values.factor}. Target ${values.factor}.`}
            />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("fitcalcs.7")} label="Solve for" value={values.solve} onChange={(value) => set('solve', value)}>
          <option value="pressure">Pressure from interference</option>
          <option value="interference">Interference from pressure</option>
        </SelectField>
        <UnitField info={fieldNote("fitcalcs.8")} label="Interface diameter" dimension="length" value={values.diameter} onChange={(value) => set('diameter', value)} />
        <UnitField info={fieldNote("fitcalcs.9")} label="Hub outer diameter" dimension="length" value={values.hub} onChange={(value) => set('hub', value)} />
        <UnitField info={fieldNote("fitcalcs.10")} label="Shaft bore" dimension="length" value={values.bore} onChange={(value) => set('bore', value)} hint="0 for a solid shaft." />
        <UnitField info={fieldNote("fitcalcs.11")} label="Diametral interference" dimension="length" value={values.interference} onChange={(value) => set('interference', value)} />
        <UnitField info={fieldNote("fitcalcs.12")} label="Contact pressure" dimension="pressure" value={values.pressure} onChange={(value) => set('pressure', value)} />
        <UnitField info={fieldNote("fitcalcs.13")} label="Engagement length" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <UnitField info={fieldNote("fitcalcs.14")} label="Modulus" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} hint="Used for a blank hub or shaft modulus." />
        <UnitField info={fieldNote("fitcalcs.15")} label="Poisson" dimension="dimensionless" value={values.poisson} onChange={(value) => set('poisson', value)} />
        <KnownSwitch on={values['use:hubModulus'] !== 'no'} onChange={(on) => set('use:hubModulus', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("fitcalcs.16")} label="Hub modulus" dimension="pressure" value={values.hubModulus ?? ''} onChange={(value) => set('hubModulus', value)} optional disabled={values['use:hubModulus'] === 'no'} />
        </KnownSwitch>
        <KnownSwitch on={values['use:shaftModulus'] !== 'no'} onChange={(on) => set('use:shaftModulus', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("fitcalcs.17")} label="Shaft modulus" dimension="pressure" value={values.shaftModulus ?? ''} onChange={(value) => set('shaftModulus', value)} optional disabled={values['use:shaftModulus'] === 'no'} />
        </KnownSwitch>
        <KnownSwitch on={values['use:hubPoisson'] !== 'no'} onChange={(on) => set('use:hubPoisson', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("fitcalcs.18")} label="Hub Poisson" dimension="dimensionless" value={values.hubPoisson ?? ''} onChange={(value) => set('hubPoisson', value)} optional disabled={values['use:hubPoisson'] === 'no'} />
        </KnownSwitch>
        <KnownSwitch on={values['use:shaftPoisson'] !== 'no'} onChange={(on) => set('use:shaftPoisson', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("fitcalcs.19")} label="Shaft Poisson" dimension="dimensionless" value={values.shaftPoisson ?? ''} onChange={(value) => set('shaftPoisson', value)} optional disabled={values['use:shaftPoisson'] === 'no'} />
        </KnownSwitch>
        <UnitField info={fieldNote("fitcalcs.20")} label="Friction" dimension="dimensionless" value={values.friction} onChange={(value) => set('friction', value)} />
        <UnitField info={fieldNote("fitcalcs.21")} label="Hub yield" dimension="pressure" value={values.yield} onChange={(value) => set('yield', value)} />
        <UnitField info={fieldNote("fitcalcs.22")} label="Hoop factor target" dimension="dimensionless" value={values.factor} onChange={(value) => set('factor', value)} />
        <UnitField info={fieldNote("fitcalcs.23")} label="Hub expansion" dimension="cte" value={values.alpha} onChange={(value) => set('alpha', value)} />
        <KnownSwitch on={values['use:shaftAlpha'] !== 'no'} onChange={(on) => set('use:shaftAlpha', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("fitcalcs.24")} label="Shaft expansion" dimension="cte" value={values.shaftAlpha ?? ''} onChange={(value) => set('shaftAlpha', value)} optional disabled={values['use:shaftAlpha'] === 'no'} hint="Blank, or the switch off, uses the hub expansion." />
        </KnownSwitch>
        <UnitField info={fieldNote("fitcalcs.25")} label="Assembly clearance" dimension="length" value={values.clearance} onChange={(value) => set('clearance', value)} />
      </div>
    </CalculatorShell>
  )
}
