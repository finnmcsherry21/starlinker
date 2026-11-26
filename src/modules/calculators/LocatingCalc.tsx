import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { KnownSwitch } from '@/components/InfoTip'
import { Callout, LimitBadge, Quantity } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { fieldNote } from '@/data/fieldNotes'
import { useDraft } from '@/hooks/useDraft'
import { locatingPins } from '@/lib/machine/locating'
import { attempt, read } from '@/modules/calculators/read'

const EXAMPLE: Record<string, string> = {
  solve: 'forward',
  roundHole: '8 mm',
  roundHolePlus: '0.015 mm',
  roundHoleMinus: '0 mm',
  roundPin: '7.990 mm',
  roundPinPlus: '0 mm',
  roundPinMinus: '0.009 mm',
  diamondHole: '8 mm',
  diamondHolePlus: '0.015 mm',
  diamondHoleMinus: '0 mm',
  diamondPin: '7.986 mm',
  diamondPinPlus: '0 mm',
  diamondPinMinus: '0.009 mm',
  centers: '50 mm',
  partTol: '0.05 mm',
  fixtureTol: '0.02 mm',
  land: '1.2 mm',
  load: '500 N',
  shear: '200 MPa',
  pressPin: '8.02 mm',
  plateHole: '8 mm',
  engagement: '12 mm',
  plateOuter: '40 mm',
  pressE: '200 GPa',
  pressNu: '0.29',
  pressMu: '0.12',
  'use:press': 'no',
  'use:plate': 'no',
  'use:pressMat': 'no',
}

const SYMBOLS = [
  ['C', 'Diametral clearance', 'Hole minus pin. The tight limit is the smallest hole on the largest pin.', 'mm'],
  ['δ', 'Radial float', 'Half the loosest round-pin clearance. That is how far the part can shift.', 'mm'],
  ['V', 'Center mismatch', 'The ± on the part added to the ± on the fixture.', 'mm'],
  ['d', 'Diamond pin', 'Largest diamond pin, the one that is hardest to insert.', 'mm'],
  ['w', 'Land width', 'Maximum land is C d / V. Wider than that and the pin jams when the centers disagree.', 'mm'],
  ['L', 'Center distance', 'Nominal distance from the round pin to the diamond pin.', 'mm'],
  ['θ', 'Angular float', 'atan((C/2) / L) each side of the diamond pin, using the loosest diamond clearance.', 'degrees'],
] as const

export function LocatingCalc() {
  const { values, set } = useDraft('locating', EXAMPLE)
  const know = (key: string) => values[`use:${key}`] !== 'no'
  const setKnow = (key: string, on: boolean) => set(`use:${key}`, on ? 'yes' : 'no')
  const result = useMemo(
    () =>
      attempt(() => {
        const band = (nominal: string, plus: string, minus: string) => ({
          nominal: read(values, nominal, 'length', nominal),
          plus: read(values, plus, 'length', plus),
          minus: read(values, minus, 'length', minus),
        })
        return locatingPins({
          roundHole: band('roundHole', 'roundHolePlus', 'roundHoleMinus'),
          roundPin: band('roundPin', 'roundPinPlus', 'roundPinMinus'),
          diamondHole: band('diamondHole', 'diamondHolePlus', 'diamondHoleMinus'),
          diamondPin: band('diamondPin', 'diamondPinPlus', 'diamondPinMinus'),
          center: read(values, 'centers', 'length', 'Center distance'),
          partTol: read(values, 'partTol', 'length', 'Part spacing'),
          fixtureTol: read(values, 'fixtureTol', 'length', 'Fixture spacing'),
          land: read(values, 'land', 'length', 'Land'),
          load: know('shear') ? read(values, 'load', 'force', 'Lateral load') : null,
          allowableShear: know('shear') ? read(values, 'shear', 'pressure', 'Shear allowable') : null,
          press: know('press')
            ? {
                pin: read(values, 'pressPin', 'length', 'Press pin'),
                hole: read(values, 'plateHole', 'length', 'Plate hole'),
                length: read(values, 'engagement', 'length', 'Engagement'),
                plateOuter: know('plate') ? read(values, 'plateOuter', 'length', 'Plate outer') : null,
                modulus: know('pressMat') ? read(values, 'pressE', 'pressure', 'Press modulus') : 200e9,
                poisson: know('pressMat') ? read(values, 'pressNu', 'dimensionless', 'Press Poisson') : 0.29,
                friction: know('pressMat') ? read(values, 'pressMu', 'dimensionless', 'Press friction') : 0.12,
              }
            : null,
        })
      }),
    [values],
  )
  const solve = values.solve ?? 'forward'
  return (
    <CalculatorShell
      calculatorId="locating"
      kicker="Fixtures"
      title="Locating pins"
      latex="w=Cd/V"
      assumptions={[
        'One round pin sets the position. One diamond pin sets the rotation and is relieved along the line of centers.',
        'Maximum land w = C d / V. C is the tightest diametral clearance, d the largest diamond pin, V the sum of the two ± center tolerances. Carr Lane diamond-pin relief, and the same relation in SME fixture practice.',
        'Float uses the loosest clearance. The round pin can shift by C/2. The angle about it is atan((C/2)/L) at the diamond pin.',
        'Shear, when you enter a load, puts the whole lateral force on the smallest round pin. Allowable shear is yours. 0.577 times tensile yield is the von Mises shear yield.',
        'A press into the plate uses the Lamé solution from the press-fit calculator (Shigley). Steel defaults are 200 GPa, Poisson 0.29, friction 0.12, unless you turn those on. A blank plate size uses ten pin diameters.',
      ]}
      summary={result.ok ? (result.value.assembles ? 'Assembles at the worst-case centers.' : 'Does not assemble at the worst-case centers.') : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <LimitBadge
              tone={result.value.assembles ? 'pass' : 'fail'}
              word={result.value.assembles ? 'Assembles' : 'Does not assemble'}
              detail={assemblyDetail(result.value)}
            />
            <Quantity label="Round-pin clearance, tight" value={result.value.roundMin} dimension="length" note="Smallest hole, largest pin" />
            <Quantity label="Round-pin clearance, loose" value={result.value.roundMax} dimension="length" note="Largest hole, smallest pin" />
            <Quantity label="Radial float" value={result.value.float} dimension="length" note="Half the loose round-pin clearance" />
            <Quantity label="Diamond clearance, tight" value={result.value.diamondMin} dimension="length" />
            <Quantity label="Center mismatch V" value={result.value.mismatch} dimension="length" note="Part ± plus fixture ±" />
            {Number.isFinite(result.value.landMax) ? (
              <Quantity label="Maximum land" value={result.value.landMax} dimension="length" note="w = C d / V" />
            ) : <p className="text-sm">Maximum land is unlimited. The center distances have no tolerance between them.</p>}
            {solve === 'mismatch' ? <Quantity label="Solved mismatch" value={result.value.mismatchCapacity} dimension="length" note="What this land can absorb" /> : null}
            {solve === 'clearance' ? <Quantity label="Solved tight clearance" value={result.value.clearanceRequired} dimension="length" note="C = w V / d" /> : null}
            <Quantity label="Angle each side" value={result.value.angleEach} dimension="angle" />
            <Quantity label="Angle total" value={result.value.angleTotal} dimension="angle" note="Both directions" />
            {result.value.shear ? (
              <>
                <Quantity label="Pin shear stress" value={result.value.shear.stress} dimension="pressure" note="Full load on the smallest round pin" />
                <Quantity label="Shear capacity" value={result.value.shear.capacity} dimension="force" />
                <LimitBadge tone={result.value.shear.factor >= 1 ? 'pass' : 'fail'} word="Shear" detail={`Factor ${result.value.shear.factor === Number.POSITIVE_INFINITY ? '∞' : result.value.shear.factor.toFixed(2)} on the allowable.`} />
              </>
            ) : <p className="text-xs text-muted">Shear: Not evaluated (input off).</p>}
            {result.value.press ? (
              result.value.press.interference > 0 ? (
                <>
                  <Quantity label="Press interference" value={result.value.press.interference} dimension="length" />
                  <Quantity label="Contact pressure" value={result.value.press.pressure} dimension="pressure" note="Lamé" />
                  <Quantity label="Press force" value={result.value.press.axial} dimension="force" note="μ times pressure times area" />
                  <Quantity label="Plate hoop" value={result.value.press.hoop} dimension="pressure" />
                </>
              ) : <Callout tone="warn">The plate hole is not smaller than the pin, so there is no press fit.</Callout>
            ) : <p className="text-xs text-muted">Press fit: Not evaluated (input off).</p>}
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("locatingcalc.0")} label="Solve for" value={solve} onChange={(value) => set('solve', value)}>
          <option value="forward">Assembly, float, and land</option>
          <option value="mismatch">Mismatch this land can absorb</option>
          <option value="clearance">Tight clearance this land needs</option>
        </SelectField>
        <UnitField info={fieldNote("locatingcalc.1")} label="Round hole diameter" dimension="length" value={values.roundHole} onChange={(value) => set('roundHole', value)} />
        <UnitField info={fieldNote("locatingcalc.2")} label="Round hole plus" dimension="length" value={values.roundHolePlus} onChange={(value) => set('roundHolePlus', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.3")} label="Round hole minus" dimension="length" value={values.roundHoleMinus} onChange={(value) => set('roundHoleMinus', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.4")} label="Round pin diameter" dimension="length" value={values.roundPin} onChange={(value) => set('roundPin', value)} />
        <UnitField info={fieldNote("locatingcalc.5")} label="Round pin plus" dimension="length" value={values.roundPinPlus} onChange={(value) => set('roundPinPlus', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.6")} label="Round pin minus" dimension="length" value={values.roundPinMinus} onChange={(value) => set('roundPinMinus', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.7")} label="Diamond hole diameter" dimension="length" value={values.diamondHole} onChange={(value) => set('diamondHole', value)} />
        <UnitField info={fieldNote("locatingcalc.8")} label="Diamond hole plus" dimension="length" value={values.diamondHolePlus} onChange={(value) => set('diamondHolePlus', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.9")} label="Diamond hole minus" dimension="length" value={values.diamondHoleMinus} onChange={(value) => set('diamondHoleMinus', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.10")} label="Diamond pin diameter" dimension="length" value={values.diamondPin} onChange={(value) => set('diamondPin', value)} />
        <UnitField info={fieldNote("locatingcalc.11")} label="Diamond pin plus" dimension="length" value={values.diamondPinPlus} onChange={(value) => set('diamondPinPlus', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.12")} label="Diamond pin minus" dimension="length" value={values.diamondPinMinus} onChange={(value) => set('diamondPinMinus', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.13")} label="Pin center distance" dimension="length" value={values.centers} onChange={(value) => set('centers', value)} />
        <UnitField info={fieldNote("locatingcalc.14")} label="Part spacing tolerance" dimension="length" value={values.partTol} onChange={(value) => set('partTol', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.15")} label="Fixture spacing tolerance" dimension="length" value={values.fixtureTol} onChange={(value) => set('fixtureTol', value)} minimum={0} />
        <UnitField info={fieldNote("locatingcalc.16")} label="Diamond land width" dimension="length" value={values.land} onChange={(value) => set('land', value)} minimum={0} />
      </div>
      <KnownSwitch on={know('shear')} onChange={(on) => setKnow('shear', on)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <UnitField info={fieldNote("locatingcalc.17")} label="Lateral load" dimension="force" value={values.load} onChange={(value) => set('load', value)} minimum={0} disabled={!know('shear')} />
          <UnitField info={fieldNote("locatingcalc.18")} label="Shear allowable" dimension="pressure" value={values.shear} onChange={(value) => set('shear', value)} minimum={0} disabled={!know('shear')} />
        </div>
        {know('shear') ? null : <p className="text-xs text-muted">Shear: Not evaluated (input off).</p>}
      </KnownSwitch>
      <KnownSwitch on={know('press')} onChange={(on) => setKnow('press', on)}>
        <div className={`grid gap-3 sm:grid-cols-2 ${know('press') ? '' : 'pointer-events-none'}`}>
          <UnitField info={fieldNote("locatingcalc.19")} label="Press pin diameter" dimension="length" value={values.pressPin} onChange={(value) => set('pressPin', value)} disabled={!know('press')} />
          <UnitField info={fieldNote("locatingcalc.20")} label="Plate hole diameter" dimension="length" value={values.plateHole} onChange={(value) => set('plateHole', value)} disabled={!know('press')} />
          <UnitField info={fieldNote("locatingcalc.21")} label="Press engagement" dimension="length" value={values.engagement} onChange={(value) => set('engagement', value)} disabled={!know('press')} />
        </div>
        {know('press') ? null : <p className="text-xs text-muted">Press fit: Not evaluated (input off).</p>}
      </KnownSwitch>
      {know('press') ? (
        <>
          <KnownSwitch on={know('plate')} onChange={(on) => setKnow('plate', on)}>
            <UnitField info={fieldNote("locatingcalc.22")} label="Plate outer diameter" dimension="length" value={values.plateOuter} onChange={(value) => set('plateOuter', value)} disabled={!know('plate')} />
            {know('plate') ? null : <p className="text-xs text-muted">Plate size: Not evaluated (input off). The plate is taken as ten pin diameters.</p>}
          </KnownSwitch>
          <KnownSwitch on={know('pressMat')} onChange={(on) => setKnow('pressMat', on)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <UnitField info={fieldNote("locatingcalc.23")} label="Press modulus" dimension="pressure" value={values.pressE} onChange={(value) => set('pressE', value)} disabled={!know('pressMat')} />
              <UnitField info={fieldNote("locatingcalc.24")} label="Press Poisson" dimension="dimensionless" value={values.pressNu} onChange={(value) => set('pressNu', value)} disabled={!know('pressMat')} />
              <UnitField info={fieldNote("locatingcalc.25")} label="Press friction" dimension="dimensionless" value={values.pressMu} onChange={(value) => set('pressMu', value)} minimum={0} disabled={!know('pressMat')} />
            </div>
            {know('pressMat') ? null : <p className="text-xs text-muted">Press material: Not evaluated (input off). Steel at 200 GPa, Poisson 0.29, friction 0.12.</p>}
          </KnownSwitch>
        </>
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

function assemblyDetail(value: ReturnType<typeof locatingPins>): string {
  if (!value.roundEnters) return 'The round pin does not enter the smallest hole.'
  if (!value.diamondEnters) return 'The diamond pin does not enter the smallest hole.'
  if (!value.landOk) return 'The land is wider than C d / V, so the diamond pin jams when the centers are at their limits.'
  return 'Both pins enter, and the land is inside the relief the center mismatch allows.'
}
