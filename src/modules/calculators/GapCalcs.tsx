import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Callout, LimitBadge, Quantity, limitTone } from '@/components/Readout'
import { ListField } from '@/components/ListField'
import { CheckField, TextField, UnitField } from '@/components/UnitField'
import { numberListError, quantityLinesError } from '@/lib/listGuard'
import { useDraft } from '@/hooks/useDraft'
import { GRAVITY } from '@/lib/constants'
import { frame2d } from '@/lib/machine/frame'
import { edgeCrackStressIntensity, parisGrowth } from '@/lib/machine/fracture'
import { armTorque, cabinetRise, carrierFill, energyChoice, indexTorque, pipeDrop, turntableTorque } from '@/lib/machine/plantExtra'
import { rectTube, robotMoment, screeningCli, smedSplit, twoLevelEffect, weibullB10, weibullReliability } from '@/lib/machine/qualityMore'
import { attempt, read } from '@/modules/calculators/read'

const MOHR: Record<string, string> = { sx: '80 MPa', sy: '20 MPa', shear: '30 MPa' }

export function MohrCalc() {
  const { values, set } = useDraft('mohr', MOHR)
  const result = useMemo(() => attempt(() => {
    const sx = read(values, 'sx', 'pressure', 'Sigma x')
    const sy = read(values, 'sy', 'pressure', 'Sigma y')
    const shear = read(values, 'shear', 'pressure', 'Shear')
    const center = (sx + sy) / 2
    const radius = Math.hypot((sx - sy) / 2, shear)
    return { center, radius, major: center + radius, minor: center - radius }
  }), [values])
  return (
    <CalculatorShell calculatorId="mohr" kicker="Structures" title="Mohr's circle" latex="\sigma_{1,2}=\sigma_{avg}\pm R" assumptions={['Plane stress. The circle is the transform of σx, σy, and τxy.', 'Principal stresses are the two ends of the horizontal diameter.']} summary={result.ok ? `Principal ${(result.value.major / 1e6).toFixed(2)} and ${(result.value.minor / 1e6).toFixed(2)} MPa.` : ''} inputs={values} results={result.ok ? (<><MohrSketch radius={result.value.radius} /><Quantity label="Major principal" value={result.value.major} dimension="pressure" /><Quantity label="Minor principal" value={result.value.minor} dimension="pressure" /><p className="text-xs text-muted">Center {(result.value.center / 1e6).toFixed(2)} MPa · radius {(result.value.radius / 1e6).toFixed(2)} MPa</p></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.0")} label="σx" dimension="pressure" value={values.sx} onChange={(value) => set('sx', value)} />
        <UnitField info={fieldNote("gapcalcs.1")} label="σy" dimension="pressure" value={values.sy} onChange={(value) => set('sy', value)} />
        <UnitField info={fieldNote("gapcalcs.2")} label="τxy" dimension="pressure" value={values.shear} onChange={(value) => set('shear', value)} />
      </div>
    </CalculatorShell>
  )
}

function MohrSketch({ radius }: { radius: number }) {
  const label = Number.isFinite(radius) ? `${(radius / 1e6).toFixed(1)} MPa` : ''
  return (
    <svg viewBox="0 0 160 80" className="h-16 w-full text-ink" role="img" aria-label="A circle whose radius is the Mohr radius">
      <circle cx="80" cy="40" r="28" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="52" y1="40" x2="108" y2="40" stroke="currentColor" />
      <text x="86" y="28" fontSize="10" fill="currentColor">{label}</text>
    </svg>
  )
}

const FRAME: Record<string, string> = { length: '2 m', modulus: '200 GPa', inertia: '1e-6 m^4', area: '1000 mm^2', load: '-500 N' }

export function FrameCalc() {
  const { values, set } = useDraft('frame', FRAME)
  const result = useMemo(() => attempt(() => {
    const length = read(values, 'length', 'length', 'Length')
    const modulus = read(values, 'modulus', 'pressure', 'Modulus')
    const inertia = read(values, 'inertia', 'secondMoment', 'Inertia')
    const area = read(values, 'area', 'area', 'Area')
    const load = read(values, 'load', 'force', 'Tip load')
    const solved = frame2d(
      [{ x: 0, y: 0, fixU: true, fixV: true, fixR: true }, { x: length, y: 0, fixU: false, fixV: false, fixR: false }],
      [{ i: 0, j: 1, modulus, area, inertia }],
      [{ node: 1, fx: 0, fy: load, moment: 0 }],
    )
    const closed = (load * length ** 3) / (3 * modulus * inertia)
    return { tip: solved[1]?.uy ?? 0, closed }
  }), [values])
  return (
    <CalculatorShell calculatorId="frame" kicker="Structures" title="Frame, first pass" latex="\delta=PL^3/3EI" assumptions={['One Euler beam element. The root is fixed. The load is vertical at the tip.', 'A portal or a weldment with more members is the same solver; this screen is the cantilever check.', 'It is not a shell model and it ignores shear deformation.']} summary={result.ok ? `Tip ${(result.value.tip * 1000).toFixed(3)} mm.` : ''} inputs={values} results={result.ok ? (<><Quantity label="Tip deflection" value={result.value.tip} dimension="length" /><p className="text-xs text-muted">Closed form PL³/3EI is {(result.value.closed * 1000).toFixed(3)} mm. The element matches it.</p></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.3")} label="Length" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <UnitField info={fieldNote("gapcalcs.4")} label="Modulus" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} />
        <UnitField info={fieldNote("gapcalcs.5")} label="Inertia" dimension="secondMoment" value={values.inertia} onChange={(value) => set('inertia', value)} />
        <UnitField info={fieldNote("gapcalcs.6")} label="Area" dimension="area" value={values.area} onChange={(value) => set('area', value)} />
        <UnitField info={fieldNote("gapcalcs.7")} label="Tip load, up positive" dimension="force" value={values.load} onChange={(value) => set('load', value)} />
      </div>
    </CalculatorShell>
  )
}

const CRACK: Record<string, string> = { stress: '100 MPa', depth: '1 mm', end: '2 mm', coefficient: '1e-12', exponent: '3', step: '1000' }

export function FractureCalc() {
  const { values, set } = useDraft('fracture', CRACK)
  const result = useMemo(() => attempt(() => {
    const stress = read(values, 'stress', 'pressure', 'Stress range')
    const depth = read(values, 'depth', 'length', 'Start depth')
    const intensity = edgeCrackStressIntensity(stress, depth)
    const grown = parisGrowth({
      stressRange: stress,
      startDepth: depth,
      endDepth: read(values, 'end', 'length', 'End depth'),
      coefficient: read(values, 'coefficient', 'dimensionless', 'Paris C'),
      exponent: read(values, 'exponent', 'dimensionless', 'Paris m'),
      cyclesPerStep: read(values, 'step', 'dimensionless', 'Step'),
    })
    return { intensity, grown }
  }), [values])
  return (
    <CalculatorShell calculatorId="fracture" kicker="Structures" title="Crack growth" latex="K_I=1.12\sigma\sqrt{\pi a}" assumptions={['Shallow edge crack in a wide plate. The 1.12 factor is the free-edge correction.', 'Paris C and m are yours. There is no default steel.', 'The integration uses a fixed cycle step and stops at 100000 steps.']} summary={result.ok ? `${result.value.grown.cycles.toFixed(0)} cycles.` : ''} inputs={values} results={result.ok ? (<><p className="text-sm">K_I <span className="num">{(result.value.intensity / 1e6).toFixed(2)} MPa√m</span></p><p className="text-sm">Cycles to the end depth <span className="num">{result.value.grown.cycles.toExponential(3)}</span></p><LimitBadge tone="na" word="Screening" detail="A failure-analysis estimate. It is not a damage-tolerance allowable." /></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.8")} label="Stress range" dimension="pressure" value={values.stress} onChange={(value) => set('stress', value)} />
        <UnitField info={fieldNote("gapcalcs.9")} label="Start depth" dimension="length" value={values.depth} onChange={(value) => set('depth', value)} />
        <UnitField info={fieldNote("gapcalcs.10")} label="End depth" dimension="length" value={values.end} onChange={(value) => set('end', value)} />
        <UnitField info={fieldNote("gapcalcs.11")} label="Paris C" dimension="dimensionless" value={values.coefficient} onChange={(value) => set('coefficient', value)} hint="In metre-MPa units consistent with K in MPa√m if you scale C yourself." />
        <UnitField info={fieldNote("gapcalcs.12")} label="Paris m" dimension="dimensionless" value={values.exponent} onChange={(value) => set('exponent', value)} />
        <UnitField info={fieldNote("gapcalcs.13")} label="Cycles per step" dimension="dimensionless" value={values.step} onChange={(value) => set('step', value)} />
      </div>
    </CalculatorShell>
  )
}

const WORK: Record<string, string> = { mass: '2 kg', length: '400 mm', alpha: '0', inertia: '0.02 kg m^2', angle: '90 deg', time: '0.4 s', radius: '200 mm', friction: '0.05', air: '800', electric: '500' }

export function WorksheetCalc() {
  const { values, set } = useDraft('worksheets', WORK)
  const result = useMemo(() => attempt(() => {
    const arm = armTorque(read(values, 'mass', 'mass', 'Mass'), read(values, 'length', 'length', 'Arm'), GRAVITY, read(values, 'alpha', 'dimensionless', 'Alpha'))
    const index = indexTorque(read(values, 'inertia', 'massMoment', 'Inertia'), read(values, 'angle', 'angle', 'Angle'), read(values, 'time', 'time', 'Time'))
    const table = turntableTorque(read(values, 'mass', 'mass', 'Mass'), read(values, 'radius', 'length', 'Radius'), read(values, 'friction', 'dimensionless', 'Friction'), GRAVITY, read(values, 'inertia', 'massMoment', 'Inertia'), index.alpha)
    const choice = energyChoice(read(values, 'air', 'dimensionless', 'Air energy'), read(values, 'electric', 'dimensionless', 'Electric energy'))
    return { arm, index, table, choice }
  }), [values])
  return (
    <CalculatorShell calculatorId="worksheets" kicker="Motion" title="Mechanism worksheets" latex="T=mgL+I\alpha" assumptions={['The arm is a uniform rod, horizontal, so gravity takes the full length.', 'The index move is triangular: peak acceleration is 4θ/t².', 'Air versus electric compares two energies you enter. It is not a compressor or a drive quote.', 'The motor calculator still does RMS torque for a screw, belt, or rotary axis.']} summary={result.ok ? `Arm ${(result.value.arm.torque).toFixed(2)} N·m. Prefer ${result.value.choice}.` : ''} inputs={values} results={result.ok ? (<><Quantity label="Arm torque" value={result.value.arm.torque} dimension="torque" /><Quantity label="Index torque" value={result.value.index.torque} dimension="torque" /><Quantity label="Turntable torque" value={result.value.table} dimension="torque" /><LimitBadge tone={result.value.choice === 'tie' ? 'na' : 'pass'} word={result.value.choice === 'air' ? 'Air' : result.value.choice === 'electric' ? 'Electric' : 'Tie'} detail="Lower of the two energies you entered. Change the joules, not a hidden rate." /></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.14")} label="Mass" dimension="mass" value={values.mass} onChange={(value) => set('mass', value)} />
        <UnitField info={fieldNote("gapcalcs.15")} label="Arm length" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <UnitField info={fieldNote("gapcalcs.16")} label="Arm angular acceleration" dimension="dimensionless" value={values.alpha} onChange={(value) => set('alpha', value)} hint="rad/s². Dimensionless here because the unit is named." />
        <UnitField info={fieldNote("gapcalcs.17")} label="Spin inertia" dimension="massMoment" value={values.inertia} onChange={(value) => set('inertia', value)} />
        <UnitField info={fieldNote("gapcalcs.18")} label="Index angle" dimension="angle" value={values.angle} onChange={(value) => set('angle', value)} />
        <UnitField info={fieldNote("gapcalcs.19")} label="Index time" dimension="time" value={values.time} onChange={(value) => set('time', value)} />
        <UnitField info={fieldNote("gapcalcs.20")} label="Turntable radius" dimension="length" value={values.radius} onChange={(value) => set('radius', value)} />
        <UnitField info={fieldNote("gapcalcs.21")} label="Turntable friction" dimension="dimensionless" value={values.friction} onChange={(value) => set('friction', value)} />
        <UnitField info={fieldNote("gapcalcs.22")} label="Pneumatic energy per cycle" dimension="dimensionless" value={values.air} onChange={(value) => set('air', value)} hint="Joules." />
        <UnitField info={fieldNote("gapcalcs.23")} label="Electric energy per cycle" dimension="dimensionless" value={values.electric} onChange={(value) => set('electric', value)} hint="Joules." />
      </div>
    </CalculatorShell>
  )
}

const CARRIER: Record<string, string> = { opening: '800 mm^2', cables: '120 mm^2\n80 mm^2\n90 mm^2' }

export function CarrierCalc() {
  const { values, set } = useDraft('carrier', CARRIER)
  const result = useMemo(() => attempt(() => {
    const areas = values.cables.split('\n').map((line) => line.trim()).filter(Boolean).map((token) => read({ area: token }, 'area', 'area', 'Cable'))
    return carrierFill(areas, read(values, 'opening', 'area', 'Opening'))
  }), [values])
  return (
    <CalculatorShell calculatorId="carrier" kicker="Hardware" title="Cable carrier" latex="fill=\sum A/A_{open}" assumptions={['Fill is cable area over the carrier opening.', 'Pass is 60% or under, a common screening limit. The carrier maker may want less.']} summary={result.ok ? `${(result.value.fill * 100).toFixed(0)}% full.` : ''} inputs={values} results={result.ok ? <LimitBadge tone={limitTone(result.value.limit, result.value.fill)} word="Fill" detail={`${(result.value.fill * 100).toFixed(1)}% against a 60% opening.`} /> : <Callout tone="warn">{result.error}</Callout>}>
      <UnitField info={fieldNote("gapcalcs.24")} label="Opening area" dimension="area" value={values.opening} onChange={(value) => set('opening', value)} />
      <ListField info={fieldNote("gapcalcs.25")} label="Cable areas, one per line" value={values.cables} onChange={(value) => set('cables', value)} error={quantityLinesError(values.cables, 'area', 'Cable area')} hint="Include the unit, such as 120 mm^2." />
    </CalculatorShell>
  )
}

const PIPE: Record<string, string> = { length: '8 m', diameter: '8 mm', velocity: '15 m/s', density: '1.2 kg/m^3', viscosity: '1.8e-5', roughness: '0.0015 mm' }

export function PipingCalc() {
  const { values, set } = useDraft('piping', PIPE)
  const result = useMemo(() => attempt(() => pipeDrop({
    length: read(values, 'length', 'length', 'Length'),
    diameter: read(values, 'diameter', 'length', 'Diameter'),
    velocity: read(values, 'velocity', 'speed', 'Velocity'),
    density: read(values, 'density', 'density', 'Density'),
    viscosity: read(values, 'viscosity', 'dimensionless', 'Viscosity'),
    roughness: read(values, 'roughness', 'length', 'Roughness'),
  })), [values])
  return (
    <CalculatorShell calculatorId="piping" kicker="Hardware" title="Air line drop" latex="\Delta P=f(L/D)\rho v^2/2" assumptions={['Darcy-Weisbach. Laminar friction is 64/Re. Turbulent friction is Swamee-Jain.', 'Viscosity is entered as Pa·s, which this field reads as a pressure number times seconds. Use 1.8e-5 Pa s for room air.', 'This is a straight-tube drop. Fittings are extra.']} summary={result.ok ? `${(result.value.drop / 1e3).toFixed(2)} kPa.` : ''} inputs={values} results={result.ok ? (<><Quantity label="Pressure drop" value={result.value.drop} dimension="pressure" /><p className="text-xs text-muted">Re {result.value.reynolds.toFixed(0)} · f {result.value.friction.toFixed(4)}</p></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.26")} label="Length" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <UnitField info={fieldNote("gapcalcs.27")} label="Inside diameter" dimension="length" value={values.diameter} onChange={(value) => set('diameter', value)} />
        <UnitField info={fieldNote("gapcalcs.28")} label="Velocity" dimension="speed" value={values.velocity} onChange={(value) => set('velocity', value)} />
        <UnitField info={fieldNote("gapcalcs.29")} label="Density" dimension="density" value={values.density} onChange={(value) => set('density', value)} />
        <UnitField info={fieldNote("gapcalcs.30")} label="Viscosity, Pa·s" dimension="dimensionless" value={values.viscosity} onChange={(value) => set('viscosity', value)} hint="1.8e-5 is room air." />
        <UnitField info={fieldNote("gapcalcs.31")} label="Roughness" dimension="length" value={values.roughness} onChange={(value) => set('roughness', value)} />
      </div>
    </CalculatorShell>
  )
}

const HEAT: Record<string, string> = { power: '80 W', area: '1.2 m^2', film: '8', limit: '15 K' }

export function CabinetCalc() {
  const { values, set } = useDraft('cabinet', HEAT)
  const result = useMemo(() => attempt(() => {
    const rise = cabinetRise(read(values, 'power', 'power', 'Power'), read(values, 'area', 'area', 'Area'), read(values, 'film', 'dimensionless', 'Film'))
    const limit = read(values, 'limit', 'deltaTemp', 'Limit')
    return { rise, limit }
  }), [values])
  return (
    <CalculatorShell calculatorId="cabinet" kicker="Hardware" title="Cabinet heat" latex="\Delta T=P/(hA)" assumptions={['Steady natural convection. The film coefficient is yours; 5 to 10 W/m²K is a starting band for free air.', 'No fan, no solar load, no hot neighbor.']} summary={result.ok ? `${result.value.rise.toFixed(1)} K.` : ''} inputs={values} results={result.ok ? (<><p className="text-sm">Rise <span className="num text-lg">{result.value.rise.toFixed(1)} K</span></p><LimitBadge tone={limitTone(result.value.limit, result.value.rise)} word="Rise" detail={`${result.value.rise.toFixed(1)} K against ${values.limit}.`} /></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.32")} label="Heat in" dimension="power" value={values.power} onChange={(value) => set('power', value)} />
        <UnitField info={fieldNote("gapcalcs.33")} label="Surface area" dimension="area" value={values.area} onChange={(value) => set('area', value)} />
        <UnitField info={fieldNote("gapcalcs.34")} label="Film coefficient" dimension="dimensionless" value={values.film} onChange={(value) => set('film', value)} hint="W/m²K." />
        <UnitField info={fieldNote("gapcalcs.35")} label="Allowed rise" dimension="deltaTemp" value={values.limit} onChange={(value) => set('limit', value)} />
      </div>
    </CalculatorShell>
  )
}

const STOCK: Record<string, string> = { width: '40 mm', height: '40 mm', wall: '3 mm', density: '2700 kg/m^3' }

export function StockCalc() {
  const { values, set } = useDraft('stock', STOCK)
  const result = useMemo(() => attempt(() => {
    const section = rectTube(read(values, 'width', 'length', 'Width'), read(values, 'height', 'length', 'Height'), read(values, 'wall', 'length', 'Wall'))
    const mass = section.area * read(values, 'density', 'density', 'Density')
    return { section, mass }
  }), [values])
  return (
    <CalculatorShell calculatorId="stock" kicker="Structures" title="Stock tube" latex="I=(BH^3-bh^3)/12" assumptions={['The tube is sharp-cornered. A real extrusion has radii, so inertia is a little high.', 'AISC wide-flange shapes are not embedded. Use the beam calculator once you have I from the mill table.', 'Presets below are nominal sizes, not certified section properties.']} summary={result.ok ? `${(result.value.mass).toFixed(3)} kg/m.` : ''} inputs={values} results={result.ok ? (<><Quantity label="Area" value={result.value.section.area} dimension="area" /><Quantity label="Ix" value={result.value.section.ix} dimension="secondMoment" /><Quantity label="Mass per length" value={result.value.mass} dimension="linearDensity" /></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="flex flex-wrap gap-2 text-sm">
        <button type="button" className="rounded-md border border-line px-2 py-1" onClick={() => { set('width', '40 mm'); set('height', '40 mm'); set('wall', '3 mm') }}>40×40×3</button>
        <button type="button" className="rounded-md border border-line px-2 py-1" onClick={() => { set('width', '50 mm'); set('height', '25 mm'); set('wall', '3 mm') }}>50×25×3</button>
        <button type="button" className="rounded-md border border-line px-2 py-1" onClick={() => { set('width', '80 mm'); set('height', '40 mm'); set('wall', '4 mm') }}>80×40×4</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.36")} label="Outside width" dimension="length" value={values.width} onChange={(value) => set('width', value)} />
        <UnitField info={fieldNote("gapcalcs.37")} label="Outside height" dimension="length" value={values.height} onChange={(value) => set('height', value)} />
        <UnitField info={fieldNote("gapcalcs.38")} label="Wall" dimension="length" value={values.wall} onChange={(value) => set('wall', value)} />
        <UnitField info={fieldNote("gapcalcs.39")} label="Density" dimension="density" value={values.density} onChange={(value) => set('density', value)} />
      </div>
    </CalculatorShell>
  )
}

const LIFE: Record<string, string> = { time: '1000 h', scale: '5000 h', shape: '2' }

export function WeibullCalc() {
  const { values, set } = useDraft('weibull', LIFE)
  const result = useMemo(() => attempt(() => {
    const scale = read(values, 'scale', 'time', 'Scale')
    const shape = read(values, 'shape', 'dimensionless', 'Shape')
    return { reliability: weibullReliability(read(values, 'time', 'time', 'Time'), scale, shape), b10: weibullB10(scale, shape) }
  }), [values])
  return (
    <CalculatorShell calculatorId="weibull" kicker="Quality" title="Weibull life" latex="R=\exp(-(t/\eta)^\beta)" assumptions={['Two-parameter Weibull. No failure-free life.', 'B10 is the time at 90% reliability.']} summary={result.ok ? `R ${(result.value.reliability * 100).toFixed(1)}%.` : ''} inputs={values} results={result.ok ? (<><p className="text-sm">Reliability <span className="num text-lg">{(result.value.reliability * 100).toFixed(1)}%</span></p><Quantity label="B10" value={result.value.b10} dimension="time" /><LimitBadge tone={limitTone(result.value.reliability, 0.9)} word="B10" detail="Reliability against 90% at the time you entered." /></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.40")} label="Time" dimension="time" value={values.time} onChange={(value) => set('time', value)} />
        <UnitField info={fieldNote("gapcalcs.41")} label="Scale η" dimension="time" value={values.scale} onChange={(value) => set('scale', value)} />
        <UnitField info={fieldNote("gapcalcs.42")} label="Shape β" dimension="dimensionless" value={values.shape} onChange={(value) => set('shape', value)} />
      </div>
    </CalculatorShell>
  )
}

const DOE: Record<string, string> = { low: '1, 3', high: '5, 7' }

export function DoeCalc() {
  const { values, set } = useDraft('doe', DOE)
  const result = useMemo(() => attempt(() => twoLevelEffect(values.low.split(/[,\s]+/).filter(Boolean).map(Number), values.high.split(/[,\s]+/).filter(Boolean).map(Number))), [values])
  return (
    <CalculatorShell calculatorId="doe" kicker="Quality" title="Two-level effect" latex="E=\bar{y}_+-\bar{y}_-" assumptions={['One factor, two levels. The effect is the difference of the means.', 'This is not a full factorial designer and it does not pick a sample size.']} summary={result.ok ? `Effect ${result.value.toFixed(3)}.` : ''} inputs={values} results={result.ok ? <p className="text-sm">Effect <span className="num text-lg">{result.value.toFixed(3)}</span> in the units of the readings.</p> : <Callout tone="warn">{result.error}</Callout>}>
      <ListField info={fieldNote("gapcalcs.43")} label="Low level readings" value={values.low} onChange={(value) => set('low', value)} error={numberListError(values.low, 'Low reading')} />
      <ListField info={fieldNote("gapcalcs.44")} label="High level readings" value={values.high} onChange={(value) => set('high', value)} error={numberListError(values.high, 'High reading')} />
    </CalculatorShell>
  )
}

const SMED: Record<string, string> = { internal: '12\n8\n5', external: '4', moved: '6 min' }

export function SmedCalc() {
  const { values, set } = useDraft('smed', SMED)
  const result = useMemo(() => attempt(() => smedSplit(
    values.internal.split(/\s+/).filter(Boolean).map(Number),
    values.external.split(/\s+/).filter(Boolean).map(Number),
    read(values, 'moved', 'time', 'Moved') / 60,
  )), [values])
  return (
    <CalculatorShell calculatorId="smed" kicker="Quality" title="Changeover" latex="saved = moved\ outside" assumptions={['Internal work stops the machine. External work can happen while it runs.', 'Moving minutes outside does not delete them. It takes them off the stopped clock.']} summary={result.ok ? `Save ${result.value.saved.toFixed(1)} min of stopped time.` : ''} inputs={values} results={result.ok ? (<><p className="text-sm">Stopped now <span className="num">{(result.value.current - result.value.saved).toFixed(1)} min</span> after the move, from an internal pile that was longer.</p><LimitBadge tone={result.value.saved > 0 ? 'pass' : 'na'} word="SMED" detail={`${result.value.saved.toFixed(1)} min leave the stopped clock. Current total ${result.value.current.toFixed(1)} min, proposed ${result.value.proposed.toFixed(1)} min.`} /></>) : <Callout tone="warn">{result.error}</Callout>}>
      <ListField info={fieldNote("gapcalcs.45")} label="Internal minutes, one per step" value={values.internal} onChange={(value) => set('internal', value)} error={numberListError(values.internal, 'Internal minutes', { min: 0 })} />
      <ListField info={fieldNote("gapcalcs.46")} label="External minutes" value={values.external} onChange={(value) => set('external', value)} error={numberListError(values.external, 'External minutes', { min: 0 })} />
      <UnitField info={fieldNote("gapcalcs.47")} label="Minutes you can move outside" dimension="time" value={values.moved} onChange={(value) => set('moved', value)} />
    </CalculatorShell>
  )
}

const ROBOT: Record<string, string> = { mass: '5 kg', reach: '800 mm', rated: '10 kg', ratedReach: '1000 mm' }

export function RobotCalc() {
  const { values, set } = useDraft('robot', ROBOT)
  const result = useMemo(() => attempt(() => robotMoment(read(values, 'mass', 'mass', 'Mass'), read(values, 'reach', 'length', 'Reach'), read(values, 'rated', 'mass', 'Rated mass'), read(values, 'ratedReach', 'length', 'Rated reach'), GRAVITY)), [values])
  return (
    <CalculatorShell calculatorId="robot" kicker="Motion" title="Robot payload" latex="m g r \le m_{rated} g r_{rated}" assumptions={['The rated payload is assumed to sit at the rated reach.', 'Wrist inertia, tool offset, and the maker’s payload curve are not in this number. Confirm the curve.']} summary={result.ok ? `Factor ${result.value.factor.toFixed(2)}.` : ''} inputs={values} results={result.ok ? (<><Quantity label="Demand moment" value={result.value.demand} dimension="torque" /><Quantity label="Rated moment" value={result.value.capacity} dimension="torque" /><LimitBadge tone={limitTone(result.value.factor, 1)} word="Payload" detail={`Rated moment / demand. Target 1. Factor ${result.value.factor.toFixed(2)}.`} /></>) : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.48")} label="Tool and part mass" dimension="mass" value={values.mass} onChange={(value) => set('mass', value)} />
        <UnitField info={fieldNote("gapcalcs.49")} label="Reach used" dimension="length" value={values.reach} onChange={(value) => set('reach', value)} />
        <UnitField info={fieldNote("gapcalcs.50")} label="Rated payload" dimension="mass" value={values.rated} onChange={(value) => set('rated', value)} />
        <UnitField info={fieldNote("gapcalcs.51")} label="Rated reach" dimension="length" value={values.ratedReach} onChange={(value) => set('ratedReach', value)} />
      </div>
    </CalculatorShell>
  )
}

const IDEAS = [
  { name: 'Toggle', when: 'You need a high force at the end of a short stroke and the link should hold if air drops.', href: '#/calculators/pneumatic' },
  { name: 'Indexer', when: 'The work is the same at a few angles and the move can be one shot.', href: '#/calculators/worksheets' },
  { name: 'Four-bar', when: 'The output has to follow a path, not just a slide.', href: '#/calculators/motor' },
  { name: 'Gripper', when: 'The part is picked, not clamped to a nest. Size the cups or the jaws before the arm.', href: '#/calculators/vacuum' },
  { name: 'Cam', when: 'The motion law is the cycle, and a servo profile would be harder to explain.', href: '#/calculators/motor' },
]

export function MechanismCalc() {
  const { values, set } = useDraft('mechanisms', { note: '' })
  return (
    <CalculatorShell calculatorId="mechanisms" kicker="Motion" title="Mechanism ideas" latex="when" assumptions={['This is a when-to-use list, not an analysis.', 'Each card opens the calculator that sizes the first number.']} summary="Five mechanisms, each with a next calculator." inputs={values} results={<LimitBadge tone="na" word="Ideas" detail="Pick one, then open its calculator. There is no pass line on a concept." />}>
      <ul className="space-y-3">
        {IDEAS.map((idea) => (
          <li key={idea.name} className="rounded-lg border border-line bg-panel p-3">
            <a className="font-medium text-accent-2 underline-offset-2 hover:underline" href={idea.href}>{idea.name}</a>
            <p className="mt-1 text-sm text-muted">{idea.when}</p>
          </li>
        ))}
      </ul>
      <TextField label="Why this one" info={fieldNote('mech.why')} multiline value={values.note ?? ''} onChange={(value) => set('note', value)} />
    </CalculatorShell>
  )
}

const MISTAKES = [
  { id: 'way', label: 'Part goes in backwards' },
  { id: 'missing', label: 'A part is missing' },
  { id: 'fastener', label: 'A fastener is skipped' },
  { id: 'order', label: 'Steps run out of order' },
]

export function PokaCalc() {
  const { values, set } = useDraft('poka', { way: 'A pin misses a hole if it is flipped.', missing: 'The nest spring does not close.', fastener: 'The bit counts the screws.', order: 'The clamp waits for the locator switch.', sensor: 'A sensor only backs up the pin.' })
  const filled = MISTAKES.filter((item) => values[item.id]?.trim()).length
  return (
    <CalculatorShell calculatorId="poka" kicker="Fixtures" title="Poka-yoke" latex="mechanical\ first" assumptions={['Write the mechanical block first. A sensor is the backup.', 'Pass means every mistake on the list has a mechanical answer.']} summary={`${filled} of ${MISTAKES.length} mistakes have a mechanical block.`} inputs={values} results={<LimitBadge tone={filled === MISTAKES.length ? 'pass' : 'fail'} word="Proofing" detail={`${filled} of ${MISTAKES.length} mistakes have a mechanical block. Target is all of them.`} />}>
      {MISTAKES.map((item) => (
        <TextField key={item.id} label={item.label} info={fieldNote('poka.answer')} multiline value={values[item.id] ?? ''} onChange={(value) => set(item.id, value)} />
      ))}
      <TextField label="Sensor, only as a backup" info={fieldNote('poka.sensor')} multiline value={values.sensor ?? ''} onChange={(value) => set('sensor', value)} />
    </CalculatorShell>
  )
}

const PPAP = [
  { id: 'records', label: 'Design records' },
  { id: 'change', label: 'Engineering change documents' },
  { id: 'flow', label: 'Process flow' },
  { id: 'fmea', label: 'PFMEA' },
  { id: 'plan', label: 'Control plan' },
  { id: 'msa', label: 'Measurement study' },
  { id: 'dims', label: 'Dimensional results' },
  { id: 'certs', label: 'Material certs' },
  { id: 'warrant', label: 'Part submission warrant' },
]

export function PpapCalc() {
  const defaults = Object.fromEntries(PPAP.map((item) => [item.id, 'no']))
  const { values, set } = useDraft('ppap', defaults)
  const included = PPAP.filter((item) => values[item.id] === 'yes').length
  return (
    <CalculatorShell calculatorId="ppap" kicker="Quality" title="PPAP outline" latex="packet" assumptions={['This is a contents list for a supplier packet, not the AIAG manual and not a warrant.', 'The buyoff tab is the characteristic list. This page only asks whether each element exists.']} summary={`${included} of ${PPAP.length} elements marked present.`} inputs={values} results={<LimitBadge tone={included === PPAP.length ? 'pass' : 'short'} word="Packet" detail={`${included} of ${PPAP.length} elements are marked present.`} />}>
      <ul className="space-y-2">
        {PPAP.map((item) => (
          <li key={item.id}>
            <CheckField info={fieldNote('ppap.item')} label={item.label} checked={values[item.id] === 'yes'} onChange={(on) => set(item.id, on ? 'yes' : 'no')} />
          </li>
        ))}
      </ul>
    </CalculatorShell>
  )
}

const CLI: Record<string, string> = { li1: '0.8', f1: '2 /min', li2: '0.4', f2: '2 /min' }

export function CliCalc() {
  const { values, set } = useDraft('cli', CLI)
  const result = useMemo(() => attempt(() => screeningCli(
    read(values, 'li1', 'dimensionless', 'LI 1'),
    read(values, 'f1', 'frequency', 'Frequency 1') * 60,
    read(values, 'li2', 'dimensionless', 'LI 2'),
    read(values, 'f2', 'frequency', 'Frequency 2') * 60,
  )), [values])
  return (
    <CalculatorShell calculatorId="cli" kicker="Safety" title="Composite lift" latex="CLI=LI_1+LI_2\,f_2/(f_1+f_2)" assumptions={['Screening composite for two tasks. The larger LI is primary. The other is scaled by its share of the frequency.', 'It is not the full NIOSH multi-task worksheet. Use the lift calculator for a single task.']} summary={result.ok ? `CLI ${result.value.toFixed(2)}.` : ''} inputs={values} results={result.ok ? <LimitBadge tone={result.value <= 1 ? 'pass' : result.value <= 1.1 ? 'short' : 'fail'} word="CLI" detail={`${result.value.toFixed(2)} against 1.0.`} /> : <Callout tone="warn">{result.error}</Callout>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("gapcalcs.52")} label="Task 1 lifting index" dimension="dimensionless" value={values.li1} onChange={(value) => set('li1', value)} />
        <UnitField info={fieldNote("gapcalcs.53")} label="Task 1 frequency" dimension="frequency" value={values.f1} onChange={(value) => set('f1', value)} />
        <UnitField info={fieldNote("gapcalcs.54")} label="Task 2 lifting index" dimension="dimensionless" value={values.li2} onChange={(value) => set('li2', value)} />
        <UnitField info={fieldNote("gapcalcs.55")} label="Task 2 frequency" dimension="frequency" value={values.f2} onChange={(value) => set('f2', value)} />
      </div>
    </CalculatorShell>
  )
}
