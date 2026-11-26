import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Callout, LimitBadge, Quantity, limitTone } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { LIFE_LINKS, SCREW_LINKS, VendorLinks } from '@/components/VendorLinks'
import { useDraft } from '@/hooks/useDraft'
import { blockEquivalent, lifeHours, linearLifeKm, loadForLife, ratingForLife, ratingLifeMillion, ratingLifeMultiple, reliabilityInService, requiredCatalogRating, selectCatalogBearing, staticFactor } from '@/lib/machine/bearing'
import { screwBuckling, screwCriticalRpm, screwDnRpm, screwLife, screwMaxSpan, screwStiffness, type ScrewEnds } from '@/lib/machine/ballscrew'
import { attempt, read } from '@/modules/calculators/read'

const BEARING: Record<string, string> = {
  solve: 'life',
  family: 'rotary',
  kind: 'ball',
  dynamic: '10 kN',
  load: '2 kN',
  staticRating: '8 kN',
  staticLoad: '2 kN',
  speed: '1000 rpm',
  lifeHours: '20000 h',
  lifeKm: '500 km',
  basis: '50 km',
  staticTarget: '2',
  useBlock: 'no',
  radial: '2000 N',
  momentA: '50 N m',
  momentB: '0 N m',
  momentC: '0 N m',
  blocks: '4',
  spanA: '200 mm',
  spanB: '150 mm',
  spanC: '200 mm',
  blocksA: '2',
  blocksB: '2',
  blocksC: '2',
}

function rpmOf(radPerSec: number) {
  return (radPerSec * 60) / (2 * Math.PI)
}

export function BearingCalc() {
  const { values, set } = useDraft('bearing', BEARING)
  const result = useMemo(
    () =>
      attempt(() => {
        const exponent = values.kind === 'roller' ? 10 / 3 : 3
        const basisM = values.family === 'linear' ? read(values, 'basis', 'length', 'Rating basis') : 0
        const required = values.family === 'linear'
          ? read(values, 'lifeKm', 'length', 'Required life')
          : read(values, 'lifeHours', 'time', 'Required life')
        const speed = values.family === 'rotary' ? rpmOf(read(values, 'speed', 'angularVelocity', 'Speed')) : 0
        let equivalent = read(values, 'load', 'force', 'Equivalent load')
        let block: number | null = null
        if (values.family === 'linear' && values.useBlock === 'yes') {
          block = blockEquivalent({
            radial: read(values, 'radial', 'force', 'Radial load'),
            momentA: read(values, 'momentA', 'torque', 'Moment A'),
            momentB: read(values, 'momentB', 'torque', 'Moment B'),
            momentC: read(values, 'momentC', 'torque', 'Moment C'),
            blocks: read(values, 'blocks', 'dimensionless', 'Blocks'),
            spanA: read(values, 'spanA', 'length', 'Span A'),
            spanB: read(values, 'spanB', 'length', 'Span B'),
            spanC: read(values, 'spanC', 'length', 'Span C'),
            blocksOnA: read(values, 'blocksA', 'dimensionless', 'Blocks on A'),
            blocksOnB: read(values, 'blocksB', 'dimensionless', 'Blocks on B'),
            blocksOnC: read(values, 'blocksC', 'dimensionless', 'Blocks on C'),
          })
          equivalent = block
        }
        const dynamic = read(values, 'dynamic', 'force', 'Dynamic rating')
        const million = values.solve === 'life'
          ? ratingLifeMillion(dynamic, equivalent, exponent)
          : values.family === 'linear'
            ? required / basisM
            : (required / 3600) * 60 * speed / 1e6
        const rating = values.solve === 'rating' ? ratingForLife(equivalent, million, exponent) : dynamic
        const solvedLoad = values.solve === 'load' ? loadForLife(dynamic, million, exponent) : equivalent
        const lifeMillion = values.solve === 'life' ? million : ratingLifeMillion(values.solve === 'rating' ? rating : dynamic, solvedLoad, exponent)
        const hours = speed > 0 ? lifeHours(lifeMillion, speed) : null
        const kilometres = values.family === 'linear' ? linearLifeKm(values.solve === 'rating' ? rating : dynamic, solvedLoad, exponent, basisM / 1000) : null
        const fs = staticFactor(read(values, 'staticRating', 'force', 'Static rating'), read(values, 'staticLoad', 'force', 'Static load'))
        const catalogText = {
          ...values,
          catalogLoad: values.catalogLoad?.trim() ? values.catalogLoad : '2.5 kN',
          catalogFactor: values.catalogFactor?.trim() ? values.catalogFactor : '1.2',
          catalogLife: values.catalogLife?.trim() ? values.catalogLife : '25000 h',
          catalogSpeed: values.catalogSpeed?.trim() ? values.catalogSpeed : '350 rpm',
          catalogReliability: values.catalogReliability?.trim() ? values.catalogReliability : '0.90',
        }
        const catalogLoad = read(catalogText, 'catalogLoad', 'force', 'Catalog radial load')
        const catalogFactor = read(catalogText, 'catalogFactor', 'dimensionless', 'Application factor')
        const catalogHours = read(catalogText, 'catalogLife', 'time', 'Catalog life') / 3600
        const catalogRpm = rpmOf(read(catalogText, 'catalogSpeed', 'angularVelocity', 'Catalog speed'))
        const catalogReliability = read(catalogText, 'catalogReliability', 'dimensionless', 'Reliability')
        const multiple = ratingLifeMultiple(catalogHours, catalogRpm)
        const requiredRating = requiredCatalogRating({ radialLoad: catalogLoad, applicationFactor: catalogFactor, lifeMultiple: multiple, reliability: catalogReliability })
        const selected = selectCatalogBearing(requiredRating / 1000)
        const service = selected ? reliabilityInService({ catalogRating: selected.c10kN * 1000, radialLoad: catalogLoad, applicationFactor: catalogFactor, lifeMultiple: multiple }) : null
        return { exponent, required, hours, kilometres, rating, solvedLoad, lifeMillion, fs, block, speed, multiple, requiredRating, selected, service }
      }),
    [values],
  )
  const summary = result.ok
    ? `L10 ${result.value.lifeMillion.toFixed(2)} million rev. Static factor ${result.value.fs.toFixed(2)}.`
    : ''

  return (
    <CalculatorShell
      calculatorId="bearing"
      kicker="Motion"
      title="Bearing and rail life"
      latex="L_{10}=(C/P)^{p}"
      assumptions={[
        'Basic rating life only. SKF’s a_SKF modification and THK’s block table are not in this number.',
        'Ball exponent is 3. Roller exponent is 10/3.',
        'A linear block load is an equal share. Moments are split by the block count and span you enter.',
        'Static pass target defaults to 2. Raise it for shock or a hanging axis.',
        'The 02-series table is the deep-groove ratings named in Shigley Table 11-2 worked problems. It is not an SKF catalog.',
      ]}
      summary={summary}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Dynamic rating used" value={result.value.rating} dimension="force" />
            <Quantity label="Equivalent load" value={result.value.solvedLoad} dimension="force" />
            <p className="border-b border-line py-2.5 text-sm">L10 <span className="num text-lg">{result.value.lifeMillion.toFixed(2)}</span> million revolutions</p>
            {result.value.hours != null ? <p className="border-b border-line py-2.5 text-sm">L10h <span className="num text-lg">{result.value.hours.toFixed(1)} h</span></p> : null}
            {result.value.kilometres != null ? <Quantity label="L10 distance" value={result.value.kilometres * 1000} dimension="length" /> : null}
            <LimitBadge
              tone={values.family === 'linear' && result.value.kilometres != null
                ? limitTone(result.value.kilometres, result.value.required / 1000)
                : result.value.hours != null
                  ? limitTone(result.value.hours, result.value.required / 3600)
                  : 'na'}
              word={values.family === 'linear' ? 'Life, km' : 'Life, hours'}
              detail={values.family === 'linear'
                ? `${(result.value.kilometres ?? 0).toFixed(0)} km against ${values.lifeKm}. Target is that life.`
                : `${(result.value.hours ?? 0).toFixed(0)} h against ${values.lifeHours}. Target is that life.`}
            />
            <LimitBadge
              tone={limitTone(result.value.fs, Number(values.staticTarget) || 2)}
              word="Static"
              detail={`Static factor ${result.value.fs.toFixed(2)} against ${values.staticTarget}. Target ${values.staticTarget}.`}
            />
            {values.family === 'rotary' ? (
              <>
                <p className="pt-2 text-sm font-medium">Catalog rating, manufacturer 2 Weibull</p>
                <p className="text-xs text-muted">Life multiple xD {result.value.multiple.toFixed(0)}. Required C10 {(result.value.requiredRating / 1000).toFixed(1)} kN.</p>
                <p className="text-sm">{result.value.selected ? `02-${result.value.selected.boreMm} mm, catalog C10 ${result.value.selected.c10kN.toFixed(1)} kN. Reliability in service ${result.value.service?.toFixed(3)}.` : 'None of the listed 02-series rows meets that rating.'}</p>
              </>
            ) : null}
            <VendorLinks links={LIFE_LINKS} />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("lifecalcs.0")} label="Solve for" value={values.solve} onChange={(value) => set('solve', value)}>
          <option value="life">Life</option>
          <option value="rating">Dynamic rating</option>
          <option value="load">Allowable load</option>
        </SelectField>
        <SelectField info={fieldNote("lifecalcs.1")} label="Family" value={values.family} onChange={(value) => set('family', value)}>
          <option value="rotary">Rotary bearing</option>
          <option value="linear">Linear guide</option>
        </SelectField>
        <SelectField info={fieldNote("lifecalcs.2")} label="Element" value={values.kind} onChange={(value) => set('kind', value)}>
          <option value="ball">Ball, p = 3</option>
          <option value="roller">Roller, p = 10/3</option>
        </SelectField>
        <UnitField info={fieldNote("lifecalcs.3")} label="Dynamic rating C" dimension="force" value={values.dynamic} onChange={(value) => set('dynamic', value)} />
        <UnitField info={fieldNote("lifecalcs.4")} label="Equivalent load P" dimension="force" value={values.load} onChange={(value) => set('load', value)} />
        <UnitField info={fieldNote("lifecalcs.5")} label="Static rating C0" dimension="force" value={values.staticRating} onChange={(value) => set('staticRating', value)} />
        <UnitField info={fieldNote("lifecalcs.6")} label="Static load P0" dimension="force" value={values.staticLoad} onChange={(value) => set('staticLoad', value)} />
        <UnitField info={fieldNote("lifecalcs.7")} label="Static factor target" dimension="dimensionless" value={values.staticTarget} onChange={(value) => set('staticTarget', value)} />
        {values.family === 'rotary' ? (
          <>
            <UnitField info={fieldNote("lifecalcs.8")} label="Speed" dimension="angularVelocity" value={values.speed} onChange={(value) => set('speed', value)} />
            <UnitField info={fieldNote("lifecalcs.9")} label="Required life" dimension="time" value={values.lifeHours} onChange={(value) => set('lifeHours', value)} />
            <UnitField info={fieldNote("lifecalcs.10")} label="Catalog radial load" dimension="force" value={values.catalogLoad ?? '2.5 kN'} onChange={(value) => set('catalogLoad', value)} />
            <UnitField info={fieldNote("lifecalcs.11")} label="Application factor" dimension="dimensionless" value={values.catalogFactor ?? '1.2'} onChange={(value) => set('catalogFactor', value)} minimum={0} />
            <UnitField info={fieldNote("lifecalcs.12")} label="Catalog life" dimension="time" value={values.catalogLife ?? '25000 h'} onChange={(value) => set('catalogLife', value)} />
            <UnitField info={fieldNote("lifecalcs.13")} label="Catalog speed" dimension="angularVelocity" value={values.catalogSpeed ?? '350 rpm'} onChange={(value) => set('catalogSpeed', value)} />
            <UnitField info={fieldNote("lifecalcs.14")} label="Reliability" dimension="dimensionless" value={values.catalogReliability ?? '0.90'} onChange={(value) => set('catalogReliability', value)} minimum={0} hint="0.90 is the catalog rating reliability." />
          </>
        ) : (
          <>
            <UnitField info={fieldNote("lifecalcs.15")} label="Required life" dimension="length" value={values.lifeKm} onChange={(value) => set('lifeKm', value)} />
            <UnitField info={fieldNote("lifecalcs.16")} label="Rating basis" dimension="length" value={values.basis} onChange={(value) => set('basis', value)} hint="50 km balls, 100 km rollers." />
            <SelectField info={fieldNote("lifecalcs.17")} label="Block load" value={values.useBlock} onChange={(value) => set('useBlock', value)}>
              <option value="no">Use the equivalent load above</option>
              <option value="yes">Compute it from forces and moments</option>
            </SelectField>
          </>
        )}
      </div>
      {values.family === 'linear' && values.useBlock === 'yes' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <RailSketch />
          <UnitField info={fieldNote("lifecalcs.18")} label="Radial load" dimension="force" value={values.radial} onChange={(value) => set('radial', value)} />
          <UnitField info={fieldNote("lifecalcs.19")} label="Blocks" dimension="dimensionless" value={values.blocks} onChange={(value) => set('blocks', value)} />
          <UnitField info={fieldNote("lifecalcs.20")} label="Moment A" dimension="torque" value={values.momentA} onChange={(value) => set('momentA', value)} />
          <UnitField info={fieldNote("lifecalcs.21")} label="Span A" dimension="length" value={values.spanA} onChange={(value) => set('spanA', value)} />
          <UnitField info={fieldNote("lifecalcs.22")} label="Blocks on A" dimension="dimensionless" value={values.blocksA} onChange={(value) => set('blocksA', value)} />
          <UnitField info={fieldNote("lifecalcs.23")} label="Moment B" dimension="torque" value={values.momentB} onChange={(value) => set('momentB', value)} />
          <UnitField info={fieldNote("lifecalcs.24")} label="Span B" dimension="length" value={values.spanB} onChange={(value) => set('spanB', value)} />
          <UnitField info={fieldNote("lifecalcs.25")} label="Blocks on B" dimension="dimensionless" value={values.blocksB} onChange={(value) => set('blocksB', value)} />
          <UnitField info={fieldNote("lifecalcs.26")} label="Moment C" dimension="torque" value={values.momentC} onChange={(value) => set('momentC', value)} />
          <UnitField info={fieldNote("lifecalcs.27")} label="Span C" dimension="length" value={values.spanC} onChange={(value) => set('spanC', value)} />
          <UnitField info={fieldNote("lifecalcs.28")} label="Blocks on C" dimension="dimensionless" value={values.blocksC} onChange={(value) => set('blocksC', value)} />
        </div>
      ) : null}
    </CalculatorShell>
  )
}

function RailSketch() {
  return (
    <svg viewBox="0 0 240 90" className="h-24 w-full text-ink" role="img" aria-label="Two blocks on a rail, span marked between them">
      <rect x="16" y="58" width="208" height="10" rx="2" fill="currentColor" opacity="0.25" />
      <rect x="48" y="34" width="36" height="24" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="156" y="34" width="36" height="24" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="66" y1="28" x2="174" y2="28" stroke="currentColor" />
      <text x="100" y="22" fontSize="11" fill="currentColor">span</text>
    </svg>
  )
}

const SCREW: Record<string, string> = {
  solve: 'speed',
  ends: 'fixed-supported',
  diameter: '20 mm',
  span: '1000 mm',
  dn: '70000',
  demand: '1500 rpm',
  modulus: '206 GPa',
  bucklingFactor: '2',
  axialRating: '5 kN',
  axialLoad: '1 kN',
  life: '20000 h',
}

export function BallscrewCalc() {
  const { values, set } = useDraft('ballscrew', SCREW)
  const ends = (['fixed-free', 'supported-supported', 'fixed-supported', 'fixed-fixed'].includes(values.ends)
    ? values.ends
    : 'fixed-supported') as ScrewEnds
  const result = useMemo(
    () =>
      attempt(() => {
        const diameter = read(values, 'diameter', 'length', 'Root diameter')
        const modulus = read(values, 'modulus', 'pressure', 'Modulus')
        const factor = read(values, 'bucklingFactor', 'dimensionless', 'Buckling factor')
        const dn = read(values, 'dn', 'dimensionless', 'DN')
        const demand = rpmOf(read(values, 'demand', 'angularVelocity', 'Demand'))
        const span = values.solve === 'span'
          ? screwMaxSpan(diameter, demand, ends)
          : read(values, 'span', 'length', 'Span')
        const speed = screwCriticalRpm(diameter, span, ends)
        const dnRpm = screwDnRpm(diameter, dn)
        const permissible = Math.min(speed.permissibleRpm, dnRpm)
        const column = screwBuckling(diameter, span, ends, modulus, factor)
        const life = screwLife(
          read(values, 'axialRating', 'force', 'Axial rating'),
          read(values, 'axialLoad', 'force', 'Axial load'),
          Math.max(demand, 1),
        )
        const stiffness = screwStiffness(diameter, span, modulus)
        const requiredLife = read(values, 'life', 'time', 'Required life') / 3600
        return { span, speed, dnRpm, permissible, demand, column, life, stiffness, requiredLife }
      }),
    [ends, values],
  )

  return (
    <CalculatorShell
      calculatorId="ballscrew"
      kicker="Motion"
      title="Ballscrew speed and life"
      latex="N_{1}=\lambda_{2}\,d/L^{2}\times 10^{7}"
      assumptions={[
        'λ2 is the THK factor and already includes 0.8. The resonance speed shown beside it is N1 / 0.8.',
        'DN uses the diameter you enter. Use the ball-center diameter from the catalog, not the nominal callout, when you have it.',
        'Buckling is Euler for a uniform round shaft. A real screw root and the nut are not in that model.',
        'Life is ball L10. Enter the catalog axial rating.',
      ]}
      summary={result.ok ? `Permissible ${result.value.permissible.toFixed(0)} rpm. Demand ${result.value.demand.toFixed(0)} rpm.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Permissible critical speed" value={result.value.speed.permissibleRpm * Math.PI / 30} dimension="angularVelocity" />
            <Quantity label="Resonance, before 0.8" value={result.value.speed.resonanceRpm * Math.PI / 30} dimension="angularVelocity" />
            <Quantity label="DN speed" value={result.value.dnRpm * Math.PI / 30} dimension="angularVelocity" />
            <Quantity label="Span used" value={result.value.span} dimension="length" />
            <Quantity label="Buckling allowable" value={result.value.column.allowable} dimension="force" />
            <Quantity label="Axial stiffness" value={result.value.stiffness} dimension="stiffness" />
            <p className="border-b border-line py-2.5 text-sm">L10h <span className="num text-lg">{result.value.life.hours.toFixed(1)} h</span></p>
            <LimitBadge
              tone={limitTone(result.value.permissible, result.value.demand)}
              word="Speed"
              detail={`Demand ${result.value.demand.toFixed(0)} rpm against min(N1, N2) = ${result.value.permissible.toFixed(0)} rpm. Target is to stay at or under that speed.`}
            />
            <LimitBadge
              tone={limitTone(result.value.life.hours, result.value.requiredLife)}
              word="Life"
              detail={`${result.value.life.hours.toFixed(0)} h against ${values.life}. Target is that life.`}
            />
            <LimitBadge
              tone={limitTone(result.value.column.allowable, readSafe(values))}
              word="Buckling"
              detail={`Axial load against Euler / ${values.bucklingFactor}. Target factor ${values.bucklingFactor}.`}
            />
            <VendorLinks links={SCREW_LINKS} />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("lifecalcs.29")} label="Solve for" value={values.solve} onChange={(value) => set('solve', value)}>
          <option value="speed">Permissible speed</option>
          <option value="span">Longest span at the demand</option>
        </SelectField>
        <SelectField info={fieldNote("lifecalcs.30")} label="Ends" value={values.ends} onChange={(value) => set('ends', value)}>
          <option value="fixed-free">Fixed-free, λ2 = 3.4</option>
          <option value="supported-supported">Supported-supported, λ2 = 9.7</option>
          <option value="fixed-supported">Fixed-supported, λ2 = 15.1</option>
          <option value="fixed-fixed">Fixed-fixed, λ2 = 21.9</option>
        </SelectField>
        <UnitField info={fieldNote("lifecalcs.31")} label="Root or ball-center diameter" dimension="length" value={values.diameter} onChange={(value) => set('diameter', value)} />
        <UnitField info={fieldNote("lifecalcs.32")} label="Span" dimension="length" value={values.span} onChange={(value) => set('span', value)} />
        <UnitField info={fieldNote("lifecalcs.33")} label="Catalog DN" dimension="dimensionless" value={values.dn} onChange={(value) => set('dn', value)} hint="Placeholder until you read the model." />
        <UnitField info={fieldNote("lifecalcs.34")} label="Demand speed" dimension="angularVelocity" value={values.demand} onChange={(value) => set('demand', value)} />
        <UnitField info={fieldNote("lifecalcs.35")} label="Modulus" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} />
        <UnitField info={fieldNote("lifecalcs.36")} label="Buckling safety factor" dimension="dimensionless" value={values.bucklingFactor} onChange={(value) => set('bucklingFactor', value)} />
        <UnitField info={fieldNote("lifecalcs.37")} label="Axial dynamic rating" dimension="force" value={values.axialRating} onChange={(value) => set('axialRating', value)} />
        <UnitField info={fieldNote("lifecalcs.38")} label="Axial load" dimension="force" value={values.axialLoad} onChange={(value) => set('axialLoad', value)} />
        <UnitField info={fieldNote("lifecalcs.39")} label="Required life" dimension="time" value={values.life} onChange={(value) => set('life', value)} />
      </div>
    </CalculatorShell>
  )
}

function readSafe(values: Record<string, string>) {
  try {
    return read(values, 'axialLoad', 'force', 'Axial load')
  } catch {
    return Number.POSITIVE_INFINITY
  }
}
