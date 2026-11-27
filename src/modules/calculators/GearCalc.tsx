import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { KnownSwitch } from '@/components/InfoTip'
import { Callout, LimitBadge, Quantity } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { fieldNote } from '@/data/fieldNotes'
import { useDraft } from '@/hooks/useDraft'
import { faceForBendingFactor, moduleForBendingFactor, spurGear, type GearFinish } from '@/lib/machine/gear'
import { attempt, read } from '@/modules/calculators/read'

const EXAMPLE: Record<string, string> = {
  solve: 'forward',
  pinionTeeth: '16',
  gearTeeth: '50',
  module: '3.175 mm',
  angle: '20 deg',
  face: '38.1 mm',
  speed: '1200 rpm',
  loadFrom: 'power',
  power: '5.174 kW',
  torque: '40 N m',
  finish: 'cut',
  pinionE: '206.8 GPa',
  pinionNu: '0.292',
  gearE: '100 GPa',
  gearNu: '0.211',
  bending: '68.95 MPa',
  contact: '578 MPa',
}

const SYMBOLS = [
  ['m', 'Module', 'Pitch diameter divided by tooth count.', 'mm'],
  ['F', 'Face width', 'Width of the narrower gear.', 'mm'],
  ['Wt', 'Transmitted load', 'Tangential force at the pitch line. Power divided by pitch-line speed, or twice the torque over the pitch diameter.', 'N'],
  ['Kv', 'Velocity factor', 'Barth factor. It multiplies the load. Cast is the largest. Shaved or ground is the smallest.', '1'],
  ['Y', 'Lewis form factor', 'Table 14-2 for 20° full-depth teeth. It goes with the module, not with the circular pitch.', '1'],
  ['σ', 'Bending stress', 'Kv Wt / (F m Y).', 'MPa'],
  ['Cp', 'Elastic coefficient', 'From the two moduli and Poisson ratios.', 'Pa^0.5'],
  ['σC', 'Contact stress', 'Compressive Hertz stress at the pitch point.', 'MPa'],
] as const

export function SpurCalc() {
  const { values, set } = useDraft('spur', EXAMPLE)
  const know = (key: string) => values[`use:${key}`] !== 'no'
  const setKnow = (key: string, on: boolean) => set(`use:${key}`, on ? 'yes' : 'no')
  const result = useMemo(
    () =>
      attempt(() => {
        const finish = (values.finish === 'cast' || values.finish === 'hobbed' || values.finish === 'ground' ? values.finish : 'cut') as GearFinish
        const base = {
          pinionTeeth: read(values, 'pinionTeeth', 'dimensionless', 'Pinion teeth'),
          gearTeeth: know('mate') ? read(values, 'gearTeeth', 'dimensionless', 'Gear teeth') : null,
          module: read(values, 'module', 'length', 'Module'),
          pressureAngle: read(values, 'angle', 'angle', 'Pressure angle'),
          face: read(values, 'face', 'length', 'Face width'),
          speed: read(values, 'speed', 'angularVelocity', 'Speed'),
          power: values.loadFrom === 'torque' ? null : read(values, 'power', 'power', 'Power'),
          torque: values.loadFrom === 'torque' ? read(values, 'torque', 'torque', 'Torque') : null,
          finish,
          pinionModulus: read(values, 'pinionE', 'pressure', 'Pinion modulus'),
          pinionPoisson: read(values, 'pinionNu', 'dimensionless', 'Pinion Poisson'),
          gearModulus: know('mate') ? read(values, 'gearE', 'pressure', 'Gear modulus') : null,
          gearPoisson: know('mate') ? read(values, 'gearNu', 'dimensionless', 'Gear Poisson') : null,
          bendingAllowable: know('bending') ? read(values, 'bending', 'pressure', 'Bending allowable') : null,
          contactAllowable: know('mate') && know('contact') ? read(values, 'contact', 'pressure', 'Contact allowable') : null,
        }
        const forward = spurGear(base)
        if ((values.solve ?? 'forward') === 'face' && base.bendingAllowable != null) {
          const face = faceForBendingFactor(base, 1)
          return { ...spurGear({ ...base, face }), solvedFace: face, solvedModule: null as number | null }
        }
        if ((values.solve ?? 'forward') === 'module' && base.bendingAllowable != null) {
          const moduleLength = moduleForBendingFactor(base, 1)
          return { ...spurGear({ ...base, module: moduleLength }), solvedFace: null as number | null, solvedModule: moduleLength }
        }
        return { ...forward, solvedFace: null as number | null, solvedModule: null as number | null }
      }),
    [values],
  )
  const mate = know('mate')
  const fromTorque = values.loadFrom === 'torque'
  return (
    <CalculatorShell
      calculatorId="spur"
      kicker="Motion"
      title="Spur gear"
      latex={String.raw`\sigma=\dfrac{K_v W_t}{F m Y}`}
      assumptions={[
        'Lewis bending is Shigley Eq. 14-8: σ = Kv Wt / (F m Y), with F and m in millimetres and Wt in newtons, so the stress is in megapascals. Y is Table 14-2 for 20° full-depth teeth. It is not the AGMA geometry factor J.',
        'Kv is the Barth velocity factor as a load multiplier, Shigley Eqs. 14-6a through 14-6d. Cast, cut or milled, hobbed or shaped, shaved or ground. AGMA later redefined Kv as the reciprocal.',
        'Contact stress is Shigley Eq. 14-14, compressive, at the pitch point: σC = −Cp times the square root of Kv Wt / (F cos φ) times (1/r1 + 1/r2). The contact factor of safety is on load, so it is the stress ratio squared.',
        'A usual face is 3 to 5 circular pitches. The pinion tooth is the one checked in bending.',
      ]}
      summary={result.ok ? `Bending ${(result.value.bendingStress / 1e6).toFixed(1)} MPa. Kv ${result.value.velocityFactor.toFixed(3)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            {result.value.solvedFace != null ? <Quantity label="Solved face width" value={result.value.solvedFace} dimension="length" note="Bending factor of 1 on the allowable" /> : null}
            {result.value.solvedModule != null ? <Quantity label="Solved module" value={result.value.solvedModule} dimension="length" note="Bending factor of 1 on the allowable" /> : null}
            <Quantity label="Pinion pitch diameter" value={result.value.pinionDiameter} dimension="length" />
            {result.value.gearDiameter != null ? <Quantity label="Gear pitch diameter" value={result.value.gearDiameter} dimension="length" /> : null}
            <Quantity label="Pitch-line velocity" value={result.value.velocity} dimension="speed" />
            <Quantity label="Transmitted load Wt" value={result.value.transmitted} dimension="force" />
            <Quantity label="Velocity factor Kv" value={result.value.velocityFactor} dimension="dimensionless" />
            <Quantity label="Lewis Y" value={result.value.lewis} dimension="dimensionless" note="20° full depth" />
            <Quantity label="Bending stress" value={result.value.bendingStress} dimension="pressure" />
            {result.value.bendingFactor != null ? (
              <LimitBadge tone={result.value.bendingFactor >= 1 ? 'pass' : 'fail'} word="Bending" detail={`Factor ${result.value.bendingFactor.toFixed(2)} on the allowable.`} />
            ) : <p className="text-xs text-muted">Bending allowable: Not evaluated (input off).</p>}
            {result.value.contactStress != null ? (
              <>
                <Quantity label="Contact stress" value={result.value.contactStress} dimension="pressure" note="Negative is compression" />
                {result.value.contactFactor != null ? (
                  <LimitBadge tone={result.value.contactFactor >= 1 ? 'pass' : 'fail'} word="Contact" detail={`Load factor ${result.value.contactFactor.toFixed(2)}. That is the stress ratio squared, because Hertz stress is not linear in the load.`} />
                ) : <p className="text-xs text-muted">Contact allowable: Not evaluated (input off).</p>}
              </>
            ) : <p className="text-xs text-muted">Contact stress: Not evaluated (input off).</p>}
            <LimitBadge
              tone={result.value.faceBand === 'typical' ? 'pass' : 'short'}
              word="Face width"
              detail={result.value.faceBand === 'typical'
                ? 'Inside 3 to 5 circular pitches.'
                : result.value.faceBand === 'narrow'
                  ? 'Narrower than 3 circular pitches.'
                  : 'Wider than 5 circular pitches.'}
            />
            {Math.abs(readSafe(values.angle) - (20 * Math.PI) / 180) > 0.01 ? (
              <Callout tone="warn">Lewis Y is the 20° full-depth table. A different pressure angle still uses that Y, and only the Hertz geometry changes.</Callout>
            ) : null}
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("spurcalc.0")} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Stresses and factors</option>
          <option value="face">Face width for a bending factor of 1</option>
          <option value="module">Module for a bending factor of 1</option>
        </SelectField>
        <UnitField info={fieldNote("spurcalc.1")} label="Pinion teeth" dimension="dimensionless" value={values.pinionTeeth} onChange={(value) => set('pinionTeeth', value)} minimum={12} />
        <UnitField info={fieldNote("spurcalc.2")} label="Module" dimension="length" value={values.module} onChange={(value) => set('module', value)} />
        <UnitField info={fieldNote("spurcalc.3")} label="Pressure angle" dimension="angle" value={values.angle} onChange={(value) => set('angle', value)} />
        <UnitField info={fieldNote("spurcalc.4")} label="Face width" dimension="length" value={values.face} onChange={(value) => set('face', value)} />
        <UnitField info={fieldNote("spurcalc.5")} label="Pinion speed" dimension="angularVelocity" value={values.speed} onChange={(value) => set('speed', value)} />
        <SelectField info={fieldNote("spurcalc.6")} label="Load from" value={values.loadFrom ?? 'power'} onChange={(value) => set('loadFrom', value)}>
          <option value="power">Power and speed</option>
          <option value="torque">Pinion torque</option>
        </SelectField>
        <UnitField info={fieldNote("spurcalc.7")} label="Power" dimension="power" value={values.power} onChange={(value) => set('power', value)} disabled={fromTorque} />
        <UnitField info={fieldNote("spurcalc.8")} label="Pinion torque" dimension="torque" value={values.torque} onChange={(value) => set('torque', value)} disabled={!fromTorque} />
        <SelectField info={fieldNote("spurcalc.9")} label="Tooth finish" value={values.finish ?? 'cut'} onChange={(value) => set('finish', value)}>
          <option value="cast">Cast profile</option>
          <option value="cut">Cut or milled</option>
          <option value="hobbed">Hobbed or shaped</option>
          <option value="ground">Shaved or ground</option>
        </SelectField>
        <UnitField info={fieldNote("spurcalc.10")} label="Pinion modulus" dimension="pressure" value={values.pinionE} onChange={(value) => set('pinionE', value)} />
        <UnitField info={fieldNote("spurcalc.11")} label="Pinion Poisson" dimension="dimensionless" value={values.pinionNu} onChange={(value) => set('pinionNu', value)} />
      </div>
      <KnownSwitch on={know('bending')} onChange={(on) => setKnow('bending', on)}>
        <UnitField info={fieldNote("spurcalc.12")} label="Bending allowable" dimension="pressure" value={values.bending} onChange={(value) => set('bending', value)} disabled={!know('bending')} />
        {know('bending') ? null : <p className="text-xs text-muted">Bending allowable: Not evaluated (input off).</p>}
      </KnownSwitch>
      <KnownSwitch on={mate} onChange={(on) => setKnow('mate', on)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <UnitField info={fieldNote("spurcalc.13")} label="Gear teeth" dimension="dimensionless" value={values.gearTeeth} onChange={(value) => set('gearTeeth', value)} minimum={12} disabled={!mate} />
          <UnitField info={fieldNote("spurcalc.14")} label="Gear modulus" dimension="pressure" value={values.gearE} onChange={(value) => set('gearE', value)} disabled={!mate} />
          <UnitField info={fieldNote("spurcalc.15")} label="Gear Poisson" dimension="dimensionless" value={values.gearNu} onChange={(value) => set('gearNu', value)} disabled={!mate} />
        </div>
        {mate ? null : <p className="text-xs text-muted">Contact stress: Not evaluated (input off).</p>}
      </KnownSwitch>
      {mate ? (
        <KnownSwitch on={know('contact')} onChange={(on) => setKnow('contact', on)}>
          <UnitField info={fieldNote("spurcalc.16")} label="Contact allowable" dimension="pressure" value={values.contact} onChange={(value) => set('contact', value)} disabled={!know('contact')} />
          {know('contact') ? null : <p className="text-xs text-muted">Contact allowable: Not evaluated (input off).</p>}
        </KnownSwitch>
      ) : null}
      <table className="w-full text-sm">
        <caption className="mb-1 text-left text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Symbols</caption>
        <thead>
          <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
            <th className="py-1 pr-3 font-medium">Symbol</th>
            <th className="py-1 pr-3 font-medium">Name</th>
            <th className="py-1 pr-3 font-medium">Meaning</th>
            <th className="py-1 font-medium">SI units</th>
          </tr>
        </thead>
        <tbody>
          {SYMBOLS.map((row) => (
            <tr key={row[0]} className="border-t border-line">
              <td className="py-1.5 pr-3">{row[0]}</td>
              <td className="py-1.5 pr-3">{row[1]}</td>
              <td className="py-1.5 pr-3 text-muted">{row[2]}</td>
              <td className="py-1.5">{row[3]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </CalculatorShell>
  )
}

function readSafe(value: string | undefined): number {
  try {
    return read({ angle: value ?? '' }, 'angle', 'angle', 'Pressure angle')
  } catch {
    return 0
  }
}
