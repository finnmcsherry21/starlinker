import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Callout, LimitBadge, Quantity, limitTone } from '@/components/Readout'
import { SelectField, TextField, UnitField } from '@/components/UnitField'
import { AIR_LINKS, SAFETY_LINKS, VendorLinks } from '@/components/VendorLinks'
import { useDraft } from '@/hooks/useDraft'
import { airConsumption, cupDiameterForForce, cupsRequired, cyclesForBudget, vacuumGrip } from '@/lib/machine/air'
import { errorBudget } from '@/lib/machine/budget'
import { clampDeflection, clampForce, diamondLand, hertzSphere, locatingCount, locatorLayout, simplySupportedPlate, veeNormal } from '@/lib/machine/fixture'
import { liftingLug, requiredPerformance, type Avoidance, type Frequency, type Severity } from '@/lib/machine/safety'
import { attempt, read } from '@/modules/calculators/read'

const AIR: Record<string, string> = {
  solve: 'flow',
  bore: '50 mm',
  rod: '20 mm',
  stroke: '100 mm',
  pressure: '6 bar',
  cycles: '30 /min',
  acting: 'double',
  budget: '200',
}

export function AirCalc() {
  const { values, set } = useDraft('air', AIR)
  const result = useMemo(
    () =>
      attempt(() => {
        const consumption = airConsumption({
          bore: read(values, 'bore', 'length', 'Bore'),
          rod: read(values, 'rod', 'length', 'Rod'),
          stroke: read(values, 'stroke', 'length', 'Stroke'),
          gaugePressure: read(values, 'pressure', 'pressure', 'Pressure'),
          cyclesPerMinute: values.solve === 'cycles' ? 1 : read(values, 'cycles', 'frequency', 'Cycles') * 60,
          doubleActing: values.acting === 'double',
        })
        const budget = read(values, 'budget', 'dimensionless', 'Budget')
        const allowed = cyclesForBudget(budget, consumption.freeAirPerCycle)
        const flow = values.solve === 'cycles' ? budget : consumption.litresPerMinute
        return { consumption, budget, allowed, flow }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="air"
      kicker="Hardware"
      title="Air consumption"
      latex="V_{free}=V(P_{abs}/P_{atm})"
      assumptions={[
        'Atmospheric pressure is 101325 Pa. Gauge pressure is added to it.',
        'Double acting adds extend and retract volumes. Single acting uses the extend volume.',
        'The budget is litres per minute of free air. 200 is a placeholder, not a compressor rating.',
      ]}
      summary={result.ok ? `${result.value.consumption.litresPerMinute.toFixed(1)} L/min at the entered cycle rate, or ${result.value.allowed.toFixed(1)} cycles/min inside the budget.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <p className="text-sm">Extend volume <span className="num">{(result.value.consumption.extendVolume * 1e6).toFixed(1)} mL</span></p>
            <p className="text-sm">Free air per cycle <span className="num">{(result.value.consumption.freeAirPerCycle * 1000).toFixed(2)} L</span></p>
            <p className="text-sm">At the entered rate <span className="num">{result.value.consumption.litresPerMinute.toFixed(1)} L/min</span></p>
            <p className="text-sm">Cycles inside the budget <span className="num">{result.value.allowed.toFixed(2)} /min</span></p>
            <LimitBadge
              tone={values.solve === 'cycles' ? 'pass' : limitTone(result.value.budget, result.value.consumption.litresPerMinute)}
              word="Compressor"
              detail={values.solve === 'cycles'
                ? `The cycle count is the number that stays inside ${values.budget} L/min.`
                : `Flow against ${values.budget} L/min. Target is to stay at or under the budget.`}
            />
            <VendorLinks links={AIR_LINKS} />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("plantcalcs.0")} label="Solve for" value={values.solve} onChange={(value) => set('solve', value)}>
          <option value="flow">Free-air flow</option>
          <option value="cycles">Cycles inside the budget</option>
        </SelectField>
        <SelectField info={fieldNote("plantcalcs.1")} label="Action" value={values.acting} onChange={(value) => set('acting', value)}>
          <option value="double">Double acting</option>
          <option value="single">Extend only</option>
        </SelectField>
        <UnitField info={fieldNote("plantcalcs.2")} label="Bore" dimension="length" value={values.bore} onChange={(value) => set('bore', value)} />
        <UnitField info={fieldNote("plantcalcs.3")} label="Rod" dimension="length" value={values.rod} onChange={(value) => set('rod', value)} />
        <UnitField info={fieldNote("plantcalcs.4")} label="Stroke" dimension="length" value={values.stroke} onChange={(value) => set('stroke', value)} />
        <UnitField info={fieldNote("plantcalcs.5")} label="Gauge pressure" dimension="pressure" value={values.pressure} onChange={(value) => set('pressure', value)} />
        <UnitField info={fieldNote("plantcalcs.6")} label="Cycles" dimension="frequency" value={values.cycles} onChange={(value) => set('cycles', value)} hint="30/min is 30 per minute." />
        <UnitField info={fieldNote("plantcalcs.7")} label="Budget" dimension="dimensionless" value={values.budget} onChange={(value) => set('budget', value)} hint="Litres per minute. The unit is in the label." />
      </div>
    </CalculatorShell>
  )
}

const VACUUM: Record<string, string> = {
  solve: 'cups',
  pressure: '0.7 bar',
  diameter: '30 mm',
  efficiency: '0.7',
  cups: '2',
  mass: '2 kg',
  accel: '5 m/s^2',
  factor: '2',
  friction: '0.5',
  orientation: 'lift',
}

export function VacuumCalc() {
  const { values, set } = useDraft('vacuum', VACUUM)
  const result = useMemo(
    () =>
      attempt(() => {
        const delta = read(values, 'pressure', 'pressure', 'Vacuum')
        const efficiency = read(values, 'efficiency', 'dimensionless', 'Efficiency')
        const orientation = values.orientation === 'side' ? 'side' as const : 'lift' as const
        const probe = vacuumGrip({
          deltaPressure: delta,
          cupDiameter: read(values, 'diameter', 'length', 'Cup diameter'),
          efficiency,
          cups: 1,
          mass: read(values, 'mass', 'mass', 'Mass'),
          acceleration: read(values, 'accel', 'acceleration', 'Acceleration'),
          safetyFactor: read(values, 'factor', 'dimensionless', 'Safety factor'),
          friction: read(values, 'friction', 'dimensionless', 'Friction'),
          orientation,
        })
        const cups = values.solve === 'cups' ? cupsRequired(probe.required, probe.cupForce) : read(values, 'cups', 'dimensionless', 'Cups')
        const diameter = values.solve === 'diameter'
          ? cupDiameterForForce(probe.required / Math.max(1, cups), delta, efficiency)
          : read(values, 'diameter', 'length', 'Cup diameter')
        const grip = vacuumGrip({
          deltaPressure: delta,
          cupDiameter: diameter,
          efficiency,
          cups,
          mass: read(values, 'mass', 'mass', 'Mass'),
          acceleration: read(values, 'accel', 'acceleration', 'Acceleration'),
          safetyFactor: read(values, 'factor', 'dimensionless', 'Safety factor'),
          friction: read(values, 'friction', 'dimensionless', 'Friction'),
          orientation,
        })
        return { grip, cups, diameter }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="vacuum"
      kicker="Hardware"
      title="Vacuum grip"
      latex="F=\Delta P\,A\,\eta"
      assumptions={[
        'A lift holds the weight plus acceleration, times the safety factor.',
        'A side grip divides that force by the friction you enter.',
        'Efficiency is a pickup factor, default 0.7, not a measured leak.',
        'Pick the cup and the ejector in SMC or Festo. This does not know either catalog.',
      ]}
      summary={result.ok ? `${result.value.cups} cups, factor ${result.value.grip.factor.toFixed(2)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Force per cup" value={result.value.grip.cupForce} dimension="force" />
            <Quantity label="Cups" value={result.value.cups} dimension="dimensionless" />
            <Quantity label="Cup diameter" value={result.value.diameter} dimension="length" />
            <Quantity label="Required force" value={result.value.grip.required} dimension="force" />
            <LimitBadge
              tone={limitTone(result.value.grip.factor, 1)}
              word="Grip"
              detail={`Available / required. The required force already includes SF ${values.factor}. Target 1.`}
            />
            <VendorLinks links={AIR_LINKS} />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("plantcalcs.8")} label="Solve for" value={values.solve} onChange={(value) => set('solve', value)}>
          <option value="cups">Number of cups</option>
          <option value="diameter">Cup diameter</option>
          <option value="check">Check the cups entered</option>
        </SelectField>
        <SelectField info={fieldNote("plantcalcs.9")} label="Orientation" value={values.orientation} onChange={(value) => set('orientation', value)}>
          <option value="lift">Lift</option>
          <option value="side">Side grip</option>
        </SelectField>
        <UnitField info={fieldNote("plantcalcs.10")} label="Vacuum differential" dimension="pressure" value={values.pressure} onChange={(value) => set('pressure', value)} />
        <UnitField info={fieldNote("plantcalcs.11")} label="Cup diameter" dimension="length" value={values.diameter} onChange={(value) => set('diameter', value)} />
        <UnitField info={fieldNote("plantcalcs.12")} label="Efficiency" dimension="dimensionless" value={values.efficiency} onChange={(value) => set('efficiency', value)} />
        <UnitField info={fieldNote("plantcalcs.13")} label="Cups" dimension="dimensionless" value={values.cups} onChange={(value) => set('cups', value)} />
        <UnitField info={fieldNote("plantcalcs.14")} label="Mass" dimension="mass" value={values.mass} onChange={(value) => set('mass', value)} />
        <UnitField info={fieldNote("plantcalcs.15")} label="Acceleration" dimension="acceleration" value={values.accel} onChange={(value) => set('accel', value)} />
        <UnitField info={fieldNote("plantcalcs.16")} label="Safety factor" dimension="dimensionless" value={values.factor} onChange={(value) => set('factor', value)} />
        <UnitField info={fieldNote("plantcalcs.17")} label="Friction" dimension="dimensionless" value={values.friction} onChange={(value) => set('friction', value)} />
      </div>
    </CalculatorShell>
  )
}

const PLATE: Record<string, string> = {
  pressure: '0.01 MPa',
  short: '200 mm',
  long: '200 mm',
  thickness: '6 mm',
  modulus: '69 GPa',
  yield: '275 MPa',
  factor: '2',
}

export function PlateCalc() {
  const { values, set } = useDraft('plate', PLATE)
  const result = useMemo(
    () =>
      attempt(() => {
        const plate = simplySupportedPlate(
          read(values, 'pressure', 'pressure', 'Pressure'),
          read(values, 'short', 'length', 'Short side'),
          read(values, 'long', 'length', 'Long side'),
          read(values, 'thickness', 'length', 'Thickness'),
          read(values, 'modulus', 'pressure', 'Modulus'),
        )
        const target = read(values, 'factor', 'dimensionless', 'Factor')
        const factor = read(values, 'yield', 'pressure', 'Yield') / plate.stress
        return { plate, factor, target }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="plate"
      kicker="Structures"
      title="Rectangular plate"
      latex="\delta=\alpha p b^4/(E t^3)"
      assumptions={[
        'Simply supported on all four edges, uniform pressure, Poisson’s ratio 0.3.',
        'b is the short side. Coefficients are interpolated from the published table.',
        'Confirm the edge condition in Roark before you treat the number as a release allowable.',
      ]}
      summary={result.ok ? `Stress factor ${result.value.factor.toFixed(2)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <PlateSketch />
            <p className="text-xs text-muted">α {result.value.plate.alpha.toFixed(4)} · β {result.value.plate.beta.toFixed(4)}</p>
            <Quantity label="Center deflection" value={result.value.plate.deflection} dimension="length" />
            <Quantity label="Bending stress" value={result.value.plate.stress} dimension="pressure" />
            <LimitBadge tone={limitTone(result.value.factor, result.value.target)} word="Plate" detail={`Yield / stress against ${values.factor}. Target ${values.factor}.`} />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("plantcalcs.18")} label="Pressure" dimension="pressure" value={values.pressure} onChange={(value) => set('pressure', value)} />
        <UnitField info={fieldNote("plantcalcs.19")} label="Short side" dimension="length" value={values.short} onChange={(value) => set('short', value)} />
        <UnitField info={fieldNote("plantcalcs.20")} label="Long side" dimension="length" value={values.long} onChange={(value) => set('long', value)} />
        <UnitField info={fieldNote("plantcalcs.21")} label="Thickness" dimension="length" value={values.thickness} onChange={(value) => set('thickness', value)} />
        <UnitField info={fieldNote("plantcalcs.22")} label="Modulus" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} />
        <UnitField info={fieldNote("plantcalcs.23")} label="Yield" dimension="pressure" value={values.yield} onChange={(value) => set('yield', value)} />
        <UnitField info={fieldNote("plantcalcs.24")} label="Factor target" dimension="dimensionless" value={values.factor} onChange={(value) => set('factor', value)} />
      </div>
    </CalculatorShell>
  )
}

function PlateSketch() {
  return (
    <svg viewBox="0 0 160 90" className="h-16 w-full text-ink" role="img" aria-label="A rectangular plate with the short side marked b">
      <rect x="20" y="16" width="120" height="60" fill="none" stroke="currentColor" strokeWidth="2" />
      <text x="70" y="50" fontSize="12" fill="currentColor">b</text>
    </svg>
  )
}

const HERTZ: Record<string, string> = {
  force: '100 N',
  radius1: '10 mm',
  radius2: '10 mm',
  flat: 'no',
  modulus: '200 GPa',
  poisson: '0.3',
  allowable: '1500 MPa',
}

export function HertzCalc() {
  const { values, set } = useDraft('hertz', HERTZ)
  const result = useMemo(
    () =>
      attempt(() => {
        const modulus = read(values, 'modulus', 'pressure', 'Modulus')
        const poisson = read(values, 'poisson', 'dimensionless', 'Poisson')
        const contact = hertzSphere(
          read(values, 'force', 'force', 'Force'),
          read(values, 'radius1', 'length', 'Radius 1'),
          values.flat === 'yes' ? null : read(values, 'radius2', 'length', 'Radius 2'),
          modulus,
          poisson,
          modulus,
          poisson,
        )
        const allowable = read(values, 'allowable', 'pressure', 'Allowable')
        return { contact, allowable }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="hertz"
      kicker="Structures"
      title="Hertz contact"
      latex="a=(3FR/4E^*)^{1/3}"
      assumptions={[
        'Sphere on sphere, or sphere on a flat when the second radius is unused.',
        'Both bodies share the modulus and Poisson you enter.',
        '1500 MPa is a screening ceiling for a hardened contact, not a material allowable. Change it.',
      ]}
      summary={result.ok ? `Peak ${(result.value.contact.peakPressure / 1e6).toFixed(0)} MPa.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Contact radius" value={result.value.contact.contactRadius} dimension="length" />
            <Quantity label="Peak pressure" value={result.value.contact.peakPressure} dimension="pressure" />
            <Quantity label="Approach" value={result.value.contact.approach} dimension="length" />
            <LimitBadge tone={limitTone(result.value.allowable, result.value.contact.peakPressure)} word="Contact" detail={`Peak against ${values.allowable}. Target is to stay at or under it.`} />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("plantcalcs.25")} label="Force" dimension="force" value={values.force} onChange={(value) => set('force', value)} />
        <UnitField info={fieldNote("plantcalcs.26")} label="Radius 1" dimension="length" value={values.radius1} onChange={(value) => set('radius1', value)} />
        <SelectField info={fieldNote("plantcalcs.27")} label="Second body" value={values.flat} onChange={(value) => set('flat', value)}>
          <option value="no">Sphere</option>
          <option value="yes">Flat</option>
        </SelectField>
        <UnitField info={fieldNote("plantcalcs.28")} label="Radius 2" dimension="length" value={values.radius2} onChange={(value) => set('radius2', value)} />
        <UnitField info={fieldNote("plantcalcs.29")} label="Modulus" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} />
        <UnitField info={fieldNote("plantcalcs.30")} label="Poisson" dimension="dimensionless" value={values.poisson} onChange={(value) => set('poisson', value)} />
        <UnitField info={fieldNote("plantcalcs.31")} label="Allowable peak" dimension="pressure" value={values.allowable} onChange={(value) => set('allowable', value)} />
      </div>
    </CalculatorShell>
  )
}

const BUDGET: Record<string, string> = {
  a: '0.02 mm',
  b: '0.01 mm',
  angle: '0.001 rad',
  offset: '100 mm',
  allowance: '0.05 mm',
}

export function BudgetCalc() {
  const { values, set } = useDraft('budget', BUDGET)
  const result = useMemo(
    () =>
      attempt(() => {
        const budget = errorBudget([
          { name: 'Term A', kind: 'length', value: read(values, 'a', 'length', 'Term A') },
          { name: 'Term B', kind: 'length', value: read(values, 'b', 'length', 'Term B') },
          { name: 'Abbe', kind: 'abbe', angle: read(values, 'angle', 'angle', 'Angle'), offset: read(values, 'offset', 'length', 'Offset') },
        ])
        const allowance = read(values, 'allowance', 'length', 'Allowance')
        return { budget, allowance }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="budget"
      kicker="Fixtures"
      title="Error budget"
      latex="\epsilon=\theta\,s"
      assumptions={[
        'Each length term is already an error, not a nominal size.',
        'The Abbe term is the angle in radians times the offset from the scale to the point that matters.',
        'Pass uses the RSS total. Worst case is shown beside it.',
      ]}
      summary={result.ok ? `RSS ${(result.value.budget.rss * 1000).toFixed(3)} mm.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Worst case" value={result.value.budget.worst} dimension="length" />
            <Quantity label="RSS" value={result.value.budget.rss} dimension="length" />
            {result.value.budget.rows.map((row) => (
              <p key={row.name} className="text-xs text-muted">{row.name}: {(row.share * 100).toFixed(0)}% of the RSS variance</p>
            ))}
            <LimitBadge tone={limitTone(result.value.allowance, result.value.budget.rss)} word="Budget" detail={`RSS against ${values.allowance}. Target is to stay inside the allowance.`} />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("plantcalcs.32")} label="Term A" dimension="length" value={values.a} onChange={(value) => set('a', value)} />
        <UnitField info={fieldNote("plantcalcs.33")} label="Term B" dimension="length" value={values.b} onChange={(value) => set('b', value)} />
        <UnitField info={fieldNote("plantcalcs.34")} label="Abbe angle" dimension="angle" value={values.angle} onChange={(value) => set('angle', value)} />
        <UnitField info={fieldNote("plantcalcs.35")} label="Abbe offset" dimension="length" value={values.offset} onChange={(value) => set('offset', value)} />
        <UnitField info={fieldNote("plantcalcs.36")} label="Allowance" dimension="length" value={values.allowance} onChange={(value) => set('allowance', value)} />
      </div>
    </CalculatorShell>
  )
}

const FIXTURE: Record<string, string> = {
  primary: '3',
  secondary: '2',
  tertiary: '1',
  clearance: '0.02 mm',
  pin: '8 mm',
  mismatch: '0.1 mm',
  land: '1.5 mm',
  weight: '300 N',
  ball: '12 mm',
  modulus: '200 GPa',
  process: '500 N',
  friction: '0.2',
  factor: '2',
  mode: 'friction',
  available: '6000 N',
}

export function FixtureCalc() {
  const { values, set } = useDraft('fixture', FIXTURE)
  const result = useMemo(
    () =>
      attempt(() => {
        const locating = locatingCount(
          read(values, 'primary', 'dimensionless', 'Primary'),
          read(values, 'secondary', 'dimensionless', 'Secondary'),
          read(values, 'tertiary', 'dimensionless', 'Tertiary'),
        )
        const land = diamondLand(
          read(values, 'clearance', 'length', 'Clearance'),
          read(values, 'pin', 'length', 'Pin'),
          read(values, 'mismatch', 'length', 'Mismatch'),
        )
        const normal = veeNormal(read(values, 'weight', 'force', 'Weight'))
        const contact = hertzSphere(
          normal,
          read(values, 'ball', 'length', 'Ball radius'),
          null,
          read(values, 'modulus', 'pressure', 'Modulus'),
          0.3,
          read(values, 'modulus', 'pressure', 'Modulus'),
          0.3,
        )
        const required = clampForce(
          read(values, 'process', 'force', 'Process force'),
          read(values, 'friction', 'dimensionless', 'Friction'),
          read(values, 'factor', 'dimensionless', 'Factor'),
          values.mode === 'positive' ? 'positive' : 'friction',
        )
        const available = read(values, 'available', 'force', 'Available clamp')
        const landNow = read(values, 'land', 'length', 'Land width')
        const span = values.span?.trim() ? read(values, 'span', 'length', 'Span') : 0.08
        const inertia = values.inertia?.trim() ? read(values, 'inertia', 'secondMoment', 'Inertia') : 1e-8
        const tolerance = values.tolerance?.trim() ? read(values, 'tolerance', 'length', 'Tolerance') : 0.05e-3
        const deflection = clampDeflection(available, span, read(values, 'modulus', 'pressure', 'Modulus'), inertia)
        const point = (key: string, fallback: string) => {
          const raw = values[key]?.trim() ? values[key] : fallback
          const [x, y] = raw.split(/[, ]+/).map(Number)
          if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${key} needs x and y in millimetres.`)
          return { x: x / 1000, y: y / 1000 }
        }
        const layout = locatorLayout({
          primary: [point('p1', '0 0'), point('p2', '40 0'), point('p3', '20 30')],
          secondary: [point('s1', '0 10'), point('s2', '0 40')],
          centerOfGravity: point('cg', '20 10'),
          minimumArea: values.minArea?.trim() ? read(values, 'minArea', 'area', 'Minimum area') : 1e-6,
          minimumSpacing: values.minSpace?.trim() ? read(values, 'minSpace', 'length', 'Minimum spacing') : 0.005,
        })
        return { locating, land, landNow, normal, contact, required, available, deflection, tolerance, layout }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="fixture"
      kicker="Fixtures"
      title="Locating and clamp"
      latex="w=Cd/V"
      assumptions={[
        '3-2-1 counts locators. Extra contacts have to be compliant or they fight the datums.',
        'Diamond land uses the small-clearance relation w = C d / V.',
        'The vee is 90° and one of three balls. Contact is sphere-on-flat at the face normal.',
        'A friction clamp divides by μ. A positive stop does not.',
      ]}
      summary={result.ok ? result.value.locating.message : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <LocatorSketch />
            <LimitBadge tone={result.value.locating.deterministic ? 'pass' : 'fail'} word="3-2-1" detail={result.value.locating.message} />
            <Quantity label="Max diamond land" value={result.value.land} dimension="length" />
            <LimitBadge tone={limitTone(result.value.land, result.value.landNow)} word="Diamond pin" detail="Land width against the maximum that still absorbs the mismatch." />
            <Quantity label="Face normal" value={result.value.normal} dimension="force" />
            <Quantity label="Hertz peak" value={result.value.contact.peakPressure} dimension="pressure" />
            <Quantity label="Clamp required" value={result.value.required} dimension="force" />
            <LimitBadge tone={limitTone(result.value.available, result.value.required)} word="Clamp" detail={`${result.value.locating.constrained} of 6 degrees of freedom. ${values.mode === 'positive' ? 'The locator takes the cut.' : 'Friction has to hold the cut.'} Target factor ${values.factor}.`} />
            <Quantity label="Clamp deflection" value={result.value.deflection} dimension="length" note="PL³/3EI" />
            <LimitBadge tone={limitTone(result.value.tolerance, result.value.deflection)} word="Distortion" detail="Deflection against the locating tolerance. Over the tolerance, the clamp is bending the part." />
            <LimitBadge tone={result.value.layout.ok ? 'pass' : 'fail'} word="Locators" detail={result.value.layout.ok ? `Primary area ${(result.value.layout.area * 1e6).toFixed(0)} mm². Secondary spacing ${(result.value.layout.secondarySpacing * 1000).toFixed(1)} mm.` : result.value.layout.issues.join(' ')} />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("plantcalcs.37")} label="Primary locators" dimension="dimensionless" value={values.primary} onChange={(value) => set('primary', value)} />
        <UnitField info={fieldNote("plantcalcs.38")} label="Secondary locators" dimension="dimensionless" value={values.secondary} onChange={(value) => set('secondary', value)} />
        <UnitField info={fieldNote("plantcalcs.39")} label="Tertiary locators" dimension="dimensionless" value={values.tertiary} onChange={(value) => set('tertiary', value)} />
        <UnitField info={fieldNote("plantcalcs.40")} label="Diametral clearance" dimension="length" value={values.clearance} onChange={(value) => set('clearance', value)} />
        <UnitField info={fieldNote("plantcalcs.41")} label="Pin diameter" dimension="length" value={values.pin} onChange={(value) => set('pin', value)} />
        <UnitField info={fieldNote("plantcalcs.42")} label="Center mismatch" dimension="length" value={values.mismatch} onChange={(value) => set('mismatch', value)} />
        <UnitField info={fieldNote("plantcalcs.43")} label="Land width" dimension="length" value={values.land} onChange={(value) => set('land', value)} />
        <UnitField info={fieldNote("plantcalcs.44")} label="Coupling weight" dimension="force" value={values.weight} onChange={(value) => set('weight', value)} />
        <UnitField info={fieldNote("plantcalcs.45")} label="Ball radius" dimension="length" value={values.ball} onChange={(value) => set('ball', value)} />
        <UnitField info={fieldNote("plantcalcs.46")} label="Modulus" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} />
        <SelectField info={fieldNote("plantcalcs.47")} label="Clamp" value={values.mode} onChange={(value) => set('mode', value)}>
          <option value="friction">Friction</option>
          <option value="positive">Positive stop</option>
        </SelectField>
        <UnitField info={fieldNote("plantcalcs.48")} label="Process force" dimension="force" value={values.process} onChange={(value) => set('process', value)} />
        <UnitField info={fieldNote("plantcalcs.49")} label="Friction" dimension="dimensionless" value={values.friction} onChange={(value) => set('friction', value)} />
        <UnitField info={fieldNote("plantcalcs.50")} label="Clamp factor" dimension="dimensionless" value={values.factor} onChange={(value) => set('factor', value)} />
        <UnitField info={fieldNote("plantcalcs.51")} label="Available clamp" dimension="force" value={values.available} onChange={(value) => set('available', value)} />
        <UnitField info={fieldNote("plantcalcs.52")} label="Part span" dimension="length" value={values.span ?? '80 mm'} onChange={(value) => set('span', value)} />
        <UnitField info={fieldNote("plantcalcs.53")} label="Part inertia" dimension="secondMoment" value={values.inertia ?? '1e-8 m^4'} onChange={(value) => set('inertia', value)} />
        <UnitField info={fieldNote("plantcalcs.54")} label="Locating tolerance" dimension="length" value={values.tolerance ?? '0.05 mm'} onChange={(value) => set('tolerance', value)} />
        <PointField label="Primary 1, mm" value={values.p1 ?? '0 0'} onChange={(value) => set('p1', value)} />
        <PointField label="Primary 2, mm" value={values.p2 ?? '40 0'} onChange={(value) => set('p2', value)} />
        <PointField label="Primary 3, mm" value={values.p3 ?? '20 30'} onChange={(value) => set('p3', value)} />
        <PointField label="Secondary 1, mm" value={values.s1 ?? '0 10'} onChange={(value) => set('s1', value)} />
        <PointField label="Secondary 2, mm" value={values.s2 ?? '0 40'} onChange={(value) => set('s2', value)} />
        <PointField label="Center of gravity, mm" value={values.cg ?? '20 10'} onChange={(value) => set('cg', value)} />
      </div>
    </CalculatorShell>
  )
}

function PointField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const bad = !/^\s*-?\d+(\.\d+)?\s+-?\d+(\.\d+)?\s*$/.test(value)
  return (
    <div className="text-sm">
      <TextField label={label} info={fieldNote('fixture.point')} value={value} onChange={onChange} />
      {bad ? <p className="mt-1 text-xs text-fail">Enter x and y in millimetres.</p> : null}
    </div>
  )
}

function LocatorSketch() {
  return (
    <svg viewBox="0 0 180 80" className="h-16 w-full text-ink" role="img" aria-label="A block with three pads on the bottom, two on the back, and one on the side">
      <rect x="40" y="20" width="90" height="40" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="55" cy="64" r="3" fill="currentColor" />
      <circle cx="85" cy="64" r="3" fill="currentColor" />
      <circle cx="115" cy="64" r="3" fill="currentColor" />
      <circle cx="36" cy="32" r="3" fill="currentColor" />
      <circle cx="36" cy="48" r="3" fill="currentColor" />
      <circle cx="134" cy="40" r="3" fill="currentColor" />
    </svg>
  )
}

const SAFETY: Record<string, string> = {
  severity: 'S2',
  frequency: 'F1',
  avoidance: 'P2',
  load: '5000 N',
  width: '60 mm',
  thickness: '10 mm',
  hole: '20 mm',
  edge: '25 mm',
  yield: '250 MPa',
  factor: '3',
  note: '',
}

export function SafetyCalc() {
  const { values, set } = useDraft('safety', SAFETY)
  const level = requiredPerformance(values.severity as Severity, values.frequency as Frequency, values.avoidance as Avoidance)
  const result = useMemo(
    () =>
      attempt(() => {
        const lug = liftingLug({
          load: read(values, 'load', 'force', 'Load'),
          width: read(values, 'width', 'length', 'Width'),
          thickness: read(values, 'thickness', 'length', 'Thickness'),
          hole: read(values, 'hole', 'length', 'Hole'),
          edge: read(values, 'edge', 'length', 'Edge'),
          yieldStrength: read(values, 'yield', 'pressure', 'Yield'),
        })
        const target = read(values, 'factor', 'dimensionless', 'Factor')
        return { lug, target }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="safety"
      kicker="Safety"
      title="Safety triage"
      latex="PL_r"
      assumptions={[
        'The letter is the required performance level from the ISO 13849-1 risk graph. It is not the PL the circuit achieves.',
        'Estimate the hazard without the safety function. Then take the design to SISTEMA or a safety engineer.',
        'The lug uses yield for tension and bearing, and 0.577 yield for tear-out shear. Default target is 3.',
        'This is not a certification, not a legal opinion, and not a below-the-hook design.',
      ]}
      summary={`PLr ${level}. ${values.note}`}
      inputs={values}
      results={
        <>
          <p className="text-sm">Required performance level <span className="num text-2xl">{level}</span></p>
          <p className="text-xs text-muted">Not a certified PL. Record the residual risk, then use SISTEMA.</p>
          {result.ok ? (
            <>
              <Quantity label="Net tension" value={result.value.lug.tension} dimension="pressure" />
              <Quantity label="Bearing" value={result.value.lug.bearing} dimension="pressure" />
              <Quantity label="Tear-out shear" value={result.value.lug.shear} dimension="pressure" />
              <LimitBadge tone={limitTone(result.value.lug.factor, result.value.target)} word="Lug" detail={`Governing factor against ${values.factor}. Target ${values.factor} on yield.`} />
            </>
          ) : <Callout tone="warn">{result.error}</Callout>}
          <VendorLinks links={SAFETY_LINKS} />
        </>
      }
    >
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
        <li>Crushing and shear at the clamp, the nest, and the press.</li>
        <li>Draw-in at belts, rolls, and the screw.</li>
        <li>Ejection of a part or a tool.</li>
        <li>Stored air, springs, and gravity that can move after you think it is off.</li>
        <li>A lift of the whole machine, which the lug check below only starts.</li>
      </ul>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("plantcalcs.55")} label="Severity" value={values.severity} onChange={(value) => set('severity', value)}>
          <option value="S1">S1 slight, normally reversible</option>
          <option value="S2">S2 serious, including death</option>
        </SelectField>
        <SelectField info={fieldNote("plantcalcs.56")} label="Exposure" value={values.frequency} onChange={(value) => set('frequency', value)}>
          <option value="F1">F1 seldom or short</option>
          <option value="F2">F2 frequent or long</option>
        </SelectField>
        <SelectField info={fieldNote("plantcalcs.57")} label="Avoidance" value={values.avoidance} onChange={(value) => set('avoidance', value)}>
          <option value="P1">P1 possible</option>
          <option value="P2">P2 scarcely possible</option>
        </SelectField>
        <UnitField info={fieldNote("plantcalcs.58")} label="Lug load" dimension="force" value={values.load} onChange={(value) => set('load', value)} />
        <UnitField info={fieldNote("plantcalcs.59")} label="Plate width" dimension="length" value={values.width} onChange={(value) => set('width', value)} />
        <UnitField info={fieldNote("plantcalcs.60")} label="Thickness" dimension="length" value={values.thickness} onChange={(value) => set('thickness', value)} />
        <UnitField info={fieldNote("plantcalcs.61")} label="Hole" dimension="length" value={values.hole} onChange={(value) => set('hole', value)} />
        <UnitField info={fieldNote("plantcalcs.62")} label="Edge, center to free edge" dimension="length" value={values.edge} onChange={(value) => set('edge', value)} />
        <UnitField info={fieldNote("plantcalcs.63")} label="Yield" dimension="pressure" value={values.yield} onChange={(value) => set('yield', value)} />
        <UnitField info={fieldNote("plantcalcs.64")} label="Lug factor target" dimension="dimensionless" value={values.factor} onChange={(value) => set('factor', value)} />
      </div>
      <TextField label="Residual risk" info={fieldNote('safety.note')} multiline value={values.note} onChange={(value) => set('note', value)} />
    </CalculatorShell>
  )
}
