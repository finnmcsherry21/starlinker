import { fieldNote } from '@/data/fieldNotes'
import { useEffect, useId, useMemo, useState } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { MaterialField } from '@/components/MaterialField'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { InfoTip, KnownSwitch } from '@/components/InfoTip'
import { CellSelect, CheckField, SelectField, TextField, UnitField } from '@/components/UnitField'
import { JOINT_TIP } from '@/modules/calculators/jointTips'
import { Button, FieldLabel } from '@/components/ui'
import { useReportValidity } from '@/components/FieldGate'
import { useDraft } from '@/hooks/useDraft'
import { deleteJointPreset, duplicateJointPreset, renameJointPreset, saveJointPreset } from '@/lib/joint/presets'
import { downloadPdf } from '@/lib/reportPdf'
import type { ReportDocument } from '@/lib/report'
import { useApp } from '@/state/useApp'
import { GRADES } from '@/lib/bolts'
import { jointSummary, type JointResult } from '@/lib/joint/analyze'
import { teePrying, type TeePrying } from '@/lib/joint/prying'
import { compareColumns, compareJointResults } from '@/lib/joint/compare'
import { INCH_LENGTHS_IN, JOINT_THREADS, METRIC_LENGTHS_MM } from '@/lib/joint/catalog'
import { ECCENTRIC_EXAMPLE, FATIGUE_EXAMPLE } from '@/lib/joint/example'
import { jointFromFields } from '@/lib/joint/fromFields'
import { coordinateError } from '@/lib/joint/pattern'
import { listRecords, saveRecord, type LibraryRecord } from '@/lib/libraryDb'
import { attempt, read } from '@/modules/calculators/read'
import { parseToSi } from '@/lib/units'

export function JointCalc() {
  const { values, set, replace } = useDraft('joint', ECCENTRIC_EXAMPLE)
  const { jointPresets, customFasteners, customMaterials, mutate } = useApp()
  const result = useMemo(() => attempt(() => jointFromFields(values)), [values])
  const tee = useMemo(() => attempt(() => {
    if (values['use:tee'] !== 'yes') return null
    const solved = (values.teeSolve ?? 'forward') === 'thickness'
    const geometry = {
      edge: read(values, 'teeEdge', 'length', 'Edge a'),
      stem: read(values, 'teeStem', 'length', 'Stem b'),
      boltDiameter: read(values, 'teeBolt', 'length', 'Bolt diameter'),
      holeDiameter: read(values, 'teeHole', 'length', 'Hole diameter'),
      pitch: read(values, 'teePitch', 'length', 'Tributary length'),
      ultimate: read(values, 'teeFu', 'pressure', 'Fitting ultimate'),
      boltTension: read(values, 'teeBoltTension', 'force', 'Bolt tension'),
      phi: read(values, 'teePhi', 'dimensionless', 'Plate factor'),
    }
    const probe = teePrying({ ...geometry, thickness: solved ? 0.01 : read(values, 'teeThick', 'length', 'Flange thickness') })
    const thickness = solved ? probe.criticalThickness : read(values, 'teeThick', 'length', 'Flange thickness')
    return teePrying({ ...geometry, thickness })
  }), [values])
  const [library, setLibrary] = useState<LibraryRecord[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const refresh = () => {
    listRecords()
      .then((rows) => setLibrary(rows.filter((row) => row.tags.includes('bolted-joint'))))
      .catch(() => setLibrary([]))
  }
  useEffect(() => {
    refresh()
  }, [])

  const thread = JOINT_THREADS.find((entry) => entry.id === values.size)
  const known = (key: string) => values[`use:${key}`] !== 'no'
  const setKnown = (key: string, on: boolean) => set(`use:${key}`, on ? 'yes' : 'no')
  const stock = thread?.system === 'inch' ? INCH_LENGTHS_IN.map((length) => `${length} in`) : METRIC_LENGTHS_MM.map((length) => `${length} mm`)
  const summary = result.ok ? jointSummary(values.name.trim() || 'Bolted joint', result.value) : ''

  return (
    <CalculatorShell
      calculatorId="joint"
      kicker="Hardware"
      title="Bolted joint"
      latex={'C = \\dfrac{k_b}{k_b+k_m} \\qquad F_b = F_i + C F_A \\qquad F_m = F_i - (1-C) F_A'}
      assumptions={[
        'First pass in the sense of Shigley Chapter 8, with the VDI 2230 tightening factor and embedding loss, and NASA-STD-5020 margins MS = n/FS − 1.',
        'In-plane shear is the elastic method: primary load shared equally, secondary load M r / Σr². It is not the instantaneous-center method.',
        'Out-of-plane moment is heel-toe about the centroid. It assumes the joint is still closed. Flange prying, when you turn it on, is the separate tee or angle check from AISC Manual Part 9.',
        'Member stiffness is a pair of cones that meet at mid-grip. The default half-angle is 30°. No washer means the cone starts at 1.5 diameters.',
        'Scatter is one model. α_A = Fmax/Fmin already includes friction scatter, so a K range is used instead of α_A, not on top of it. Embedding and temperature come after that choice.',
        'Bolt stress uses the maximum preload on the temperature range. Separation and slip use the minimum on that range. The single temperature change is not added as well. Load factors multiply external loads only.',
        'Screening endurance is min(0.5 Sut, 700 MPa), times 0.7 for cut threads. That is not Shigley Table 8-17 and not a code allowable.',
        'Strengths are typical or specification minimums, labeled on the grade. Confirm the fastener specification before a released tool.',
      ]}
      summary={summary}
      inputs={values}
      results={result.ok ? <Summary result={result.value} prying={tee.ok ? tee.value : null} teeError={tee.ok ? null : tee.error} teeOn={values['use:tee'] === 'yes'} /> : <Callout tone="warn">{result.error}</Callout>}
      footer={
        result.ok ? (
          <div className="space-y-4">
            {result.value.warnings.length ? (
              <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
                {result.value.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            ) : null}
            <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
              <div>
                <PatternPlot
                  bolts={result.value.bolts}
                  centroid={{ x: result.value.centroidX, y: result.value.centroidY }}
                  load={values.usePoint === 'yes' && result.ok ? loadPoint(values) : null}
                  criticalId={result.value.criticalId}
                />
                <PreloadBand min={result.value.preloadMin} nominal={result.value.preloadNominal} max={result.value.preloadMax} />
              </div>
              <BoltTable result={result.value} />
            </div>
          </div>
        ) : null
      }
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => replace(ECCENTRIC_EXAMPLE)}>
          Eccentric example
        </Button>
        <Button variant="ghost" size="sm" onClick={() => replace(FATIGUE_EXAMPLE)}>
          Fatigue example
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            if (!result.ok) {
              setNotice(result.error)
              return
            }
            const document = jointPacket(values.name.trim() || 'Bolted joint', values, summary, result.value)
            downloadPdf(document, `${(values.name || 'joint').replace(/[^\w\- ]+/g, '')}.pdf`).catch((caught: unknown) => {
              setNotice(caught instanceof Error ? caught.message : 'Could not build the PDF.')
            })
          }}
        >
          Export PDF
        </Button>
      </div>
      <JointCompare presets={jointPresets ?? []} />
      <PresetBar
        presets={jointPresets ?? []}
        onSave={() => {
          if (!result.ok) {
            setNotice(result.error)
            return
          }
          mutate((state) => ({ ...state, jointPresets: saveJointPreset(state.jointPresets, values.name || 'Bolted joint', values, summary) }))
          setNotice('Saved in the notebook. It is included in the JSON and zip backup.')
        }}
        onLoad={(id) => {
          const preset = jointPresets.find((entry) => entry.id === id)
          if (!preset) return
          replace({ ...ECCENTRIC_EXAMPLE, ...preset.inputs, name: preset.name })
          setNotice(`Loaded “${preset.name}”.`)
        }}
        onRename={(id) => {
          const preset = jointPresets.find((entry) => entry.id === id)
          const name = preset ? window.prompt('New name', preset.name) : null
          if (!name) return
          mutate((state) => ({ ...state, jointPresets: renameJointPreset(state.jointPresets, id, name) }))
        }}
        onDuplicate={(id) => mutate((state) => ({ ...state, jointPresets: duplicateJointPreset(state.jointPresets, id) }))}
        onDelete={(id) => {
          const preset = jointPresets.find((entry) => entry.id === id)
          if (!preset || !window.confirm(`Delete “${preset.name}”?`)) return
          mutate((state) => ({ ...state, jointPresets: deleteJointPreset(state.jointPresets, id) }))
        }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id="joint-name" label="Joint name" info={fieldNote('joint.name')} value={values.name ?? ''} onChange={(value) => set('name', value)} />
        <SelectField label="Pattern" info={JOINT_TIP.pattern} value={values.pattern} onChange={(pattern) => set('pattern', pattern)}>
          <option value="rectangular">Rectangular grid</option>
          <option value="circular">Bolt circle</option>
          <option value="linear">Linear</option>
          <option value="custom">Custom X-Y</option>
        </SelectField>
        {values.pattern === 'rectangular' ? (
          <>
            <UnitField label="Columns" info={JOINT_TIP.pattern} dimension="dimensionless" value={values.cols} onChange={(value) => set('cols', value)} minimum={1} />
            <UnitField label="Rows" info={JOINT_TIP.pattern} dimension="dimensionless" value={values.rows} onChange={(value) => set('rows', value)} minimum={1} />
            <UnitField label="Column pitch" info={JOINT_TIP.pattern} dimension="length" value={values.pitchX} onChange={(value) => set('pitchX', value)} />
            <UnitField label="Row pitch" info={JOINT_TIP.pattern} dimension="length" value={values.pitchY} onChange={(value) => set('pitchY', value)} />
          </>
        ) : null}
        {values.pattern === 'circular' ? (
          <>
            <UnitField label="Bolt count" info={JOINT_TIP.circle} dimension="dimensionless" value={values.count} onChange={(value) => set('count', value)} minimum={1} />
            <UnitField label="Bolt-circle radius" info={JOINT_TIP.circle} dimension="length" value={values.radius} onChange={(value) => set('radius', value)} />
            <UnitField label="Start angle" info={JOINT_TIP.circle} dimension="angle" value={values.start} onChange={(value) => set('start', value)} signed />
          </>
        ) : null}
        {values.pattern === 'linear' ? (
          <>
            <UnitField label="Bolt count" info={JOINT_TIP.pattern} dimension="dimensionless" value={values.count} onChange={(value) => set('count', value)} minimum={1} />
            <UnitField label="Spacing" info={JOINT_TIP.pattern} dimension="length" value={values.pitchX} onChange={(value) => set('pitchX', value)} />
          </>
        ) : null}
      </div>
      {values.pattern === 'custom' ? <CoordinateField value={values.points} onChange={(value) => set('points', value)} /> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          info={JOINT_TIP.fastener}
          label="Fastener"
          value={values.size}
          onChange={(size) => {
            const saved = (customFasteners ?? []).find((entry) => entry.id === size)
            if (saved) {
              replace({
                ...values,
                size: 'custom',
                customNominal: saved.nominal,
                customPitch: saved.pitch,
                customArea: saved.tensileArea,
                customProof: saved.proof,
                customYield: saved.yield,
                customUltimate: saved.ultimate,
              })
              return
            }
            const nextThread = JOINT_THREADS.find((entry) => entry.id === size)
            const grade = GRADES.find((entry) => entry.id === values.grade)
            const next: Record<string, string> = { ...values, size }
            if (nextThread && grade && grade.system !== 'both' && grade.system !== nextThread.system) {
              next.grade = nextThread.system === 'metric' ? '10.9' : 'sae-8'
            }
            replace(next)
          }}
        >
          <optgroup label="Metric coarse">
            {JOINT_THREADS.filter((entry) => entry.system === 'metric' && !entry.id.includes('x')).map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </optgroup>
          <optgroup label="Metric fine">
            {JOINT_THREADS.filter((entry) => entry.system === 'metric' && entry.id.includes('x')).map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </optgroup>
          <optgroup label="UNC">
            {JOINT_THREADS.filter((entry) => entry.label.includes('UNC')).map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </optgroup>
          <optgroup label="UNF">
            {JOINT_THREADS.filter((entry) => entry.label.includes('UNF')).map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </optgroup>
          {(customFasteners ?? []).length ? (
            <optgroup label="Saved fasteners">
              {(customFasteners ?? []).map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
            </optgroup>
          ) : null}
        </SelectField>
        <SelectField label="Property class" info={JOINT_TIP.grade} value={values.grade} onChange={(grade) => set('grade', grade)}>
          {GRADES.filter((grade) => !thread || grade.system === 'both' || grade.system === thread.system).map((grade) => (
            <option key={grade.id} value={grade.id}>{grade.label}</option>
          ))}
        </SelectField>
        <SelectField
          info={JOINT_TIP.length}
          label="Stock length"
          value={stock.includes(values.length) ? values.length : 'custom'}
          onChange={(length) => {
            if (length !== 'custom') set('length', length)
          }}
        >
          <option value="custom">Custom, edit the field</option>
          {stock.map((length) => (
            <option key={length} value={length}>{length}</option>
          ))}
        </SelectField>
        <UnitField label="Bolt length" info={JOINT_TIP.length} dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <SelectField label="Joint" info={JOINT_TIP.grip} value={values.joint} onChange={(joint) => set('joint', joint)}>
          <option value="through">Through bolt and nut</option>
          <option value="tapped">Tapped hole</option>
        </SelectField>
        {values.joint === 'through' ? (
          <SelectField label="Nut" info={JOINT_TIP.grade} value={values.nut} onChange={(nut) => set('nut', nut)}>
            <option value="same">Same class as the bolt</option>
            {GRADES.filter((grade) => !thread || grade.system === 'both' || grade.system === thread.system).map((grade) => (
              <option key={grade.id} value={grade.id}>{grade.label}</option>
            ))}
          </SelectField>
        ) : null}
        <SelectField label="Washer" info={JOINT_TIP.washer} value={values.washer} onChange={(washer) => set('washer', washer)}>
          <option value="none">None, cone from 1.5d</option>
          <option value="iso">ISO 7089, where tabulated</option>
          <option value="custom">Custom washer</option>
        </SelectField>
        {values.washer !== 'none' ? (
          <SelectField label="Washer ends" info={JOINT_TIP.washer} value={values.washerEnds} onChange={(washerEnds) => set('washerEnds', washerEnds)}>
            <option value="head">Under the head</option>
            <option value="both">Head and nut</option>
          </SelectField>
        ) : null}
        {values.washer === 'custom' ? (
          <>
            <UnitField label="Washer outside diameter" info={JOINT_TIP.washer} dimension="length" value={values.washerOd} onChange={(value) => set('washerOd', value)} />
            <UnitField label="Washer thickness" info={JOINT_TIP.washer} dimension="length" value={values.washerT} onChange={(value) => set('washerT', value)} />
          </>
        ) : null}
        <UnitField label="Hole diameter" info={JOINT_TIP.hole} dimension="length" value={values.hole} onChange={(value) => set('hole', value)} />
        <KnownSwitch on={known('plate')} onChange={(on) => setKnown('plate', on)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <UnitField label="Plate width" info={JOINT_TIP.edge} dimension="length" value={values.plateW ?? ''} onChange={(value) => set('plateW', value)} optional disabled={!known('plate')} hint="Blank skips the edge-distance check. The pattern origin is the plate center." />
            <UnitField label="Plate height" info={JOINT_TIP.edge} dimension="length" value={values.plateH ?? ''} onChange={(value) => set('plateH', value)} optional disabled={!known('plate')} hint="Used with the width for center-to-edge distance." />
          </div>
          {known('plate') ? null : <p className="text-xs text-muted">Edge distance: Not evaluated (input off).</p>}
        </KnownSwitch>
        <UnitField label="Cone half-angle" info={JOINT_TIP.cone} dimension="angle" value={values.cone} onChange={(value) => set('cone', value)} minimum={0} hint="30° is the Shigley frustum." />
        <SelectField label="Thread length" info={JOINT_TIP.engagement} value={values.threadMode} onChange={(threadMode) => set('threadMode', threadMode)}>
          <option value="standard">Standard 2d + 6 mm, or 2d + 1/4 in</option>
          <option value="custom">Custom thread length</option>
        </SelectField>
        {values.threadMode === 'custom' ? (
          <UnitField label="Thread length" info={JOINT_TIP.engagement} dimension="length" value={values.threadLength} onChange={(value) => set('threadLength', value)} />
        ) : null}
        <SelectField label="Shear plane" info={JOINT_TIP.grip} value={values.shearPlane} onChange={(shearPlane) => set('shearPlane', shearPlane)}>
          <option value="shank">Shank</option>
          <option value="thread">Threads</option>
        </SelectField>
        <UnitField label="Thread engagement" info={JOINT_TIP.engagement} dimension="length" value={values.engagement} onChange={(value) => set('engagement', value)} hint="Nut thickness, or the depth in a tapped hole." />
      </div>

      <div className="space-y-3">
        <div className="flex items-end gap-3">
          <div className="w-40">
            <SelectField
              info={JOINT_TIP.layer}
              label="Layers"
              value={values.layers}
              onChange={(layers) => {
                const next: Record<string, string> = { ...values, layers }
                const count = Number(layers)
                for (let index = 0; index < count; index += 1) {
                  if (!next[`l${index}`]) next[`l${index}`] = 'steel-1018-cd'
                  if (!next[`l${index}t`]) next[`l${index}t`] = '10 mm'
                }
                replace(next)
              }}
            >
              {['1', '2', '3', '4', '5', '6'].map((count) => (
                <option key={count} value={count}>{count}</option>
              ))}
            </SelectField>
          </div>
          <p className="pb-2 text-xs text-muted">Head to nut. A tapped hole uses the last layer for the internal thread.</p>
        </div>
        {Array.from({ length: Number(values.layers) || 0 }, (_, index) => (
          <div key={index} className="grid gap-3 sm:grid-cols-2">
            <MaterialField info={fieldNote("jointcalc.0")} syncGlobal={false} label={`Layer ${index + 1}`} value={values[`l${index}`] === 'custom' ? '' : (values[`l${index}`] ?? 'steel-1018-cd')} onChange={(id) => set(`l${index}`, id)} />
            {(customMaterials ?? []).length ? (
              <CellSelect info={fieldNote('joint.savedMaterial')} label={`Saved material ${index + 1}`} value={values[`l${index}`] === 'custom' ? (values[`l${index}id`] ?? '') : ''} onChange={(event) => {
                  const saved = (customMaterials ?? []).find((entry) => entry.id === event.target.value)
                  if (!saved) return
                  replace({ ...values, [`l${index}`]: 'custom', [`l${index}id`]: saved.id, [`l${index}name`]: saved.name, [`l${index}e`]: saved.modulus, [`l${index}cte`]: saved.expansion, [`l${index}sy`]: saved.yield, [`l${index}su`]: saved.ultimate })
                }}>
                  <option value="">Built-in material above</option>
                  {(customMaterials ?? []).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </CellSelect>
            ) : null}
            <UnitField label={`Layer ${index + 1} thickness`} info={JOINT_TIP.layer} dimension="length" value={values[`l${index}t`] ?? '10 mm'} onChange={(value) => set(`l${index}t`, value)} />
          </div>
        ))}
        <KnownSwitch on={known('emodulus')} onChange={(on) => setKnown('emodulus', on)}>
          <UnitField label="Modulus override" info={JOINT_TIP.layer} dimension="pressure" value={values.eOverride} onChange={(value) => set('eOverride', value)} optional disabled={!known('emodulus')} hint="Blank, or the switch off, uses each layer’s own modulus." />
          {known('emodulus') ? null : <p className="text-xs text-muted">Modulus override: Not evaluated (input off).</p>}
        </KnownSwitch>
        <KnownSwitch on={known('gasket')} onChange={(on) => setKnown('gasket', on)}>
        <SelectField label="Gasket" info={JOINT_TIP.gasket} disabled={!known('gasket')} value={values.gasket ?? 'no'} onChange={(gasket) => set('gasket', gasket)}>
          <option value="no">No gasket</option>
          <option value="yes">Gasket in the stack</option>
        </SelectField>
        {values.gasket === 'yes' ? (
          <>
            <UnitField label="Gasket thickness" info={JOINT_TIP.gasket} dimension="length" value={values.gasketT ?? '2 mm'} onChange={(value) => set('gasketT', value)} />
            <UnitField label="Gasket modulus" info={JOINT_TIP.gasket} dimension="pressure" value={values.gasketE ?? '100 MPa'} onChange={(value) => set('gasketE', value)} hint="A compressed sheet is often near 100 MPa to a few GPa. You enter it." />
            <UnitField label="Gasket expansion" info={JOINT_TIP.gasket} dimension="cte" value={values.gasketA ?? '200 ppm/K'} onChange={(value) => set('gasketA', value)} />
          </>
        ) : null}
        {known('gasket') ? null : <p className="text-xs text-muted">Gasket: Not evaluated (input off).</p>}
        </KnownSwitch>
        <KnownSwitch on={known('dowels')} onChange={(on) => setKnown('dowels', on)}>
        <SelectField label="Shear pins" info={JOINT_TIP.dowel} disabled={!known('dowels')} value={values.dowels ?? 'no'} onChange={(dowels) => set('dowels', dowels)}>
          <option value="no">Bolts carry the shear</option>
          <option value="yes">Dowels carry the pattern shear</option>
        </SelectField>
        {values.dowels === 'yes' ? (
          <>
            <UnitField label="Dowel count" info={JOINT_TIP.dowel} dimension="dimensionless" value={values.dowelN ?? '2'} onChange={(value) => set('dowelN', value)} minimum={1} />
            <UnitField label="Dowel diameter" info={JOINT_TIP.dowel} dimension="length" value={values.dowelD ?? '8 mm'} onChange={(value) => set('dowelD', value)} />
            <UnitField label="Bearing thickness" info={JOINT_TIP.dowel} dimension="length" value={values.dowelT ?? '10 mm'} onChange={(value) => set('dowelT', value)} />
            <UnitField label="Dowel yield" info={JOINT_TIP.dowel} dimension="pressure" value={values.dowelSy ?? '370 MPa'} onChange={(value) => set('dowelSy', value)} />
          </>
        ) : null}
        {known('dowels') ? null : <p className="text-xs text-muted">Dowels: Not evaluated (input off).</p>}
        </KnownSwitch>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField label="Axial tension" info={JOINT_TIP.load} dimension="force" value={values.axial} onChange={(value) => set('axial', value)} signed hint="Positive separates the joint. Shared by the bolts, then by C." />
        <UnitField label="Shear X" info={JOINT_TIP.load} dimension="force" value={values.shearX} onChange={(value) => set('shearX', value)} signed />
        <UnitField label="Shear Y" info={JOINT_TIP.load} dimension="force" value={values.shearY} onChange={(value) => set('shearY', value)} signed />
        <SelectField label="In-plane moment" info={JOINT_TIP.offset} value={values.usePoint} onChange={(usePoint) => set('usePoint', usePoint)}>
          <option value="yes">From the load point</option>
          <option value="no">Enter the moment</option>
        </SelectField>
        {values.usePoint === 'yes' ? (
          <>
            <UnitField label="Load point x" info={JOINT_TIP.offset} dimension="length" value={values.loadX} onChange={(value) => set('loadX', value)} signed />
            <UnitField label="Load point y" info={JOINT_TIP.offset} dimension="length" value={values.loadY} onChange={(value) => set('loadY', value)} signed />
          </>
        ) : (
          <UnitField label="In-plane moment" info={JOINT_TIP.offset} dimension="torque" value={values.momentZ} onChange={(value) => set('momentZ', value)} signed hint="Positive is counterclockwise." />
        )}
        <KnownSwitch on={known('prying')} onChange={(on) => setKnown('prying', on)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <UnitField label="Moment about x" info={JOINT_TIP.prying} dimension="torque" value={values.momentX} onChange={(value) => set('momentX', value)} signed disabled={!known('prying')} hint="Positive tensions bolts at +y." />
            <UnitField label="Moment about y" info={JOINT_TIP.prying} dimension="torque" value={values.momentY} onChange={(value) => set('momentY', value)} signed disabled={!known('prying')} hint="Positive tensions bolts at +x." />
          </div>
          {known('prying') ? null : <p className="text-xs text-muted">Out-of-plane moment: Not evaluated (input off).</p>}
        </KnownSwitch>
        <KnownSwitch on={values['use:tee'] === 'yes'} onChange={(on) => set('use:tee', on ? 'yes' : 'no')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField info={fieldNote("jointpry.0")} label="Prying result" value={values.teeSolve ?? 'forward'} onChange={(value) => set('teeSolve', value)} disabled={values['use:tee'] !== 'yes'}>
              <option value="forward">Available tension, from this flange</option>
              <option value="thickness">Thickness with no prying</option>
            </SelectField>
            <UnitField info={fieldNote("jointpry.1")} label="Edge a" dimension="length" value={values.teeEdge ?? '1.43 in'} onChange={(value) => set('teeEdge', value)} disabled={values['use:tee'] !== 'yes'} />
            <UnitField info={fieldNote("jointpry.2")} label="Stem b" dimension="length" value={values.teeStem ?? '3.26 in'} onChange={(value) => set('teeStem', value)} disabled={values['use:tee'] !== 'yes'} />
            <UnitField info={fieldNote("jointpry.3")} label="Bolt diameter" dimension="length" value={values.teeBolt ?? '0.875 in'} onChange={(value) => set('teeBolt', value)} disabled={values['use:tee'] !== 'yes'} />
            <UnitField info={fieldNote("jointpry.4")} label="Hole diameter" dimension="length" value={values.teeHole ?? '0.9375 in'} onChange={(value) => set('teeHole', value)} disabled={values['use:tee'] !== 'yes'} />
            <UnitField info={fieldNote("jointpry.5")} label="Tributary length" dimension="length" value={values.teePitch ?? '2.90 in'} onChange={(value) => set('teePitch', value)} disabled={values['use:tee'] !== 'yes'} />
            <UnitField info={fieldNote("jointpry.6")} label="Flange thickness" dimension="length" value={values.teeThick ?? '0.625 in'} onChange={(value) => set('teeThick', value)} disabled={values['use:tee'] !== 'yes' || (values.teeSolve ?? 'forward') === 'thickness'} />
            <UnitField info={fieldNote("jointpry.7")} label="Fitting ultimate" dimension="pressure" value={values.teeFu ?? '58 ksi'} onChange={(value) => set('teeFu', value)} disabled={values['use:tee'] !== 'yes'} />
            <UnitField info={fieldNote("jointpry.8")} label="Bolt tension Bc" dimension="force" value={values.teeBoltTension ?? '40.2 kip'} onChange={(value) => set('teeBoltTension', value)} disabled={values['use:tee'] !== 'yes'} />
            <UnitField info={fieldNote("jointpry.9")} label="Plate factor φ" dimension="dimensionless" value={values.teePhi ?? '0.90'} onChange={(value) => set('teePhi', value)} disabled={values['use:tee'] !== 'yes'} />
          </div>
          {values['use:tee'] === 'yes' ? null : <p className="text-xs text-muted">Flange prying: Not evaluated (input off). Combined shear and tension still use the distortion-energy check.</p>}
        </KnownSwitch>
        <table className="w-full text-sm">
          <caption className="mb-1 text-left text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Prying symbols</caption>
          <thead>
            <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
              <th className="py-1 pr-3 font-medium">Symbol</th>
              <th className="py-1 pr-3 font-medium">Name</th>
              <th className="py-1 pr-3 font-medium">Meaning</th>
              <th className="py-1 font-medium">SI units</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['a′', 'Edge lever', 'Bolt centerline to the fitting edge, plus half a bolt diameter, and not more than 1.25b plus that half diameter.', 'mm'],
              ['b′', 'Stem lever', 'Bolt centerline to the stem face, minus half a bolt diameter.', 'mm'],
              ['δ', 'Hole factor', '1 − hole diameter / tributary length.', '1'],
              ['tc', 'No-prying thickness', 'Flange thickness that develops Bc with Q = 1.', 'mm'],
              ['Q', 'Prying factor', 'Available applied tension divided by Bc. 1 means the flange does not pry.', '1'],
            ].map((row) => (
              <tr key={row[0]} className="border-t border-line">
                <td className="py-1.5 pr-3">{row[0]}</td>
                <td className="py-1.5 pr-3">{row[1]}</td>
                <td className="py-1.5 pr-3 text-muted">{row[2]}</td>
                <td className="py-1.5">{row[3]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <UnitField label="Limit load factor" info={JOINT_TIP.load} dimension="dimensionless" value={values.limitFactor} onChange={(value) => set('limitFactor', value)} minimum={0} hint="Yield, separation, slip, fatigue, and bearing." />
        <UnitField label="Ultimate load factor" info={JOINT_TIP.load} dimension="dimensionless" value={values.ultimateFactor} onChange={(value) => set('ultimateFactor', value)} minimum={0} hint="Ultimate and thread stripping." />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Preload from" info={JOINT_TIP.preload} value={values.preloadMode} onChange={(preloadMode) => set('preloadMode', preloadMode)}>
          <option value="nut-factor">Torque and nut factor K</option>
          <option value="friction">Thread and under-head friction</option>
        </SelectField>
        <UnitField label="Torque" info={JOINT_TIP.torque} dimension="torque" value={values.torque} onChange={(value) => set('torque', value)} />
        {values.preloadMode === 'friction' ? (
          <>
            <UnitField label="Thread friction" info={JOINT_TIP.k} dimension="dimensionless" value={values.muT} onChange={(value) => set('muT', value)} minimum={0} />
            <UnitField label="Under-head friction" info={JOINT_TIP.k} dimension="dimensionless" value={values.muC} onChange={(value) => set('muC', value)} minimum={0} />
          </>
        ) : (
          <>
            <UnitField label="Nut factor K" info={JOINT_TIP.k} dimension="dimensionless" value={values.k} onChange={(value) => set('k', value)} minimum={0} hint="T = K F d. Dry steel is often 0.20." />
            <SelectField label="K range" info={JOINT_TIP.alpha} disabled={!known('scatter')} value={values.kBand ?? 'no'} onChange={(kBand) => replace({
              ...values,
              kBand,
              kMin: values.kMin?.trim() ? values.kMin : '0.15',
              kMax: values.kMax?.trim() ? values.kMax : '0.25',
            })}>
              <option value="no">Single K</option>
              <option value="yes">Low and high K</option>
            </SelectField>
            {values.kBand === 'yes' ? (
              <>
                <UnitField label="Low nut factor" info={JOINT_TIP.k} dimension="dimensionless" value={values.kMin ?? ''} onChange={(value) => set('kMin', value)} minimum={0} />
                <UnitField label="High nut factor" info={JOINT_TIP.k} dimension="dimensionless" value={values.kMax ?? ''} onChange={(value) => set('kMax', value)} minimum={0} />
              </>
            ) : null}
          </>
        )}
        <div className="sm:col-span-2">
          <KnownSwitch on={known('scatter')} onChange={(on) => setKnown('scatter', on)}>
            {known('scatter') ? null : <p className="text-xs text-muted">Preload scatter: Not evaluated (input off).</p>}
          </KnownSwitch>
        </div>
        {known('scatter') && values.kBand === 'yes' ? (
          <p className="text-xs text-muted sm:col-span-2">K range is the scatter model. α_A is not applied on top of it, because α_A already includes friction scatter.</p>
        ) : null}
        {known('scatter') && values.kBand !== 'yes' ? (
          <UnitField label="Tightening factor α_A" info={JOINT_TIP.alpha} dimension="dimensionless" value={values.alphaA} onChange={(value) => set('alphaA', value)} minimum={1} hint="VDI 2230. Used only when you are not entering a K range." />
        ) : null}
        <KnownSwitch on={known('thermal')} onChange={(on) => setKnown('thermal', on)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <UnitField label="Cold temperature" info={JOINT_TIP.temp} dimension="deltaTemp" value={values.tCold ?? '-20 degC'} onChange={(value) => set('tCold', value)} signed disabled={!known('thermal')} />
            <UnitField label="Hot temperature" info={JOINT_TIP.temp} dimension="deltaTemp" value={values.tHot ?? '60 degC'} onChange={(value) => set('tHot', value)} signed disabled={!known('thermal')} />
            <UnitField label="Temperature change" info={JOINT_TIP.temp} dimension="deltaTemp" value={values.deltaT} onChange={(value) => set('deltaT', value)} signed disabled={!known('thermal')} />
          </div>
          {known('thermal') ? null : <p className="text-xs text-muted">Thermal preload: Not evaluated (input off).</p>}
        </KnownSwitch>
        <UnitField label="Embedding" info={JOINT_TIP.embed} dimension="length" value={values.embed} onChange={(value) => set('embed', value)} hint="A few micrometres is typical. Try 0.005 mm." />
        <UnitField label="Friction interfaces" info={JOINT_TIP.faces} dimension="dimensionless" value={values.interfaces} onChange={(value) => set('interfaces', value)} minimum={0} />
        <UnitField label="Joint friction" info={JOINT_TIP.friction} dimension="dimensionless" value={values.mu} onChange={(value) => set('mu', value)} minimum={0} hint="Slip capacity is μ times the minimum clamp, per interface." />
        <UnitField label="Yield factor of safety" info={JOINT_TIP.load} dimension="dimensionless" value={values.fsy} onChange={(value) => set('fsy', value)} minimum={0} />
        <UnitField label="Ultimate factor of safety" info={JOINT_TIP.load} dimension="dimensionless" value={values.fsu} onChange={(value) => set('fsu', value)} minimum={0} />
        <UnitField label="Separation factor of safety" info={JOINT_TIP.load} dimension="dimensionless" value={values.fsep} onChange={(value) => set('fsep', value)} minimum={0} hint="Also used for slip." />
        <KnownSwitch on={known('fatigue')} onChange={(on) => setKnown('fatigue', on)}>
        <SelectField label="Thread finish" info={JOINT_TIP.fatigue} disabled={!known('fatigue')} value={values.threadFinish} onChange={(threadFinish) => set('threadFinish', threadFinish)}>
          <option value="rolled">Rolled</option>
          <option value="cut">Cut, 0.7 on the screening endurance</option>
        </SelectField>
        <SelectField label="Endurance" info={JOINT_TIP.fatigue} disabled={!known('fatigue')} value={values.enduranceMode} onChange={(enduranceMode) => set('enduranceMode', enduranceMode)}>
          <option value="screening">Screening, min(0.5 Sut, 700 MPa)</option>
          <option value="entered">Enter Se</option>
        </SelectField>
        {values.enduranceMode === 'entered' ? (
          <UnitField label="Endurance Se" info={JOINT_TIP.fatigue} dimension="pressure" value={values.se} onChange={(value) => set('se', value)} disabled={!known('fatigue')} hint="Shigley Table 8-17 is 162 MPa for a rolled M12." />
        ) : null}
        {known('fatigue') ? null : <p className="text-xs text-muted">Fatigue: Not evaluated (input off).</p>}
        </KnownSwitch>
      </div>

      <div className="space-y-2 rounded-lg border border-line bg-panel-2/60 p-3">
        <p className="text-sm font-medium">Work library</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => {
              if (!result.ok) {
                setNotice(result.error)
                return
              }
              const now = new Date().toISOString()
              const title = values.name.trim() || 'Bolted joint'
              saveRecord({
                id: crypto.randomUUID(),
                title,
                kind: 'note',
                tags: ['bolted-joint'],
                lessons: '',
                summary: jointSummary(title, result.value),
                createdAt: now,
                updatedAt: now,
                snapshot: values,
              })
                .then(() => {
                  setNotice(`Saved “${title}” to the work library.`)
                  refresh()
                })
                .catch((caught: unknown) => setNotice(caught instanceof Error ? caught.message : 'Could not save the joint.'))
            }}
          >
            Save joint
          </Button>
          <CellSelect info={fieldNote('joint.library')} label="Load a saved joint" className="h-8" value="" onChange={(event) => {
                const row = library.find((entry) => entry.id === event.target.value)
                if (!row || !isDraft(row.snapshot)) {
                  setNotice('That library record has no joint draft.')
                  return
                }
                replace({ ...ECCENTRIC_EXAMPLE, ...row.snapshot })
                setNotice(`Loaded “${row.title}”.`)
              }}
            >
              <option value="">{library.length ? 'Choose a saved joint' : 'No saved joints'}</option>
              {library.map((row) => (
                <option key={row.id} value={row.id}>{row.title}</option>
              ))}
          </CellSelect>
        </div>
        {notice ? <p className="text-xs text-muted">{notice}</p> : null}
      </div>
    </CalculatorShell>
  )
}

function Summary({ result, prying, teeError, teeOn }: { result: JointResult; prying: TeePrying | null; teeError: string | null; teeOn: boolean }) {
  const bolt = result.bolts.find((entry) => entry.critical)
  const dfm = result.warnings.filter((warning) => warning.startsWith('DFM'))
  return (
    <>
      {dfm.map((warning) => <Callout key={warning} tone="warn">{warning}</Callout>)}
      <Quantity label="Bolt stiffness kb" value={result.kb} dimension="stiffness" />
      <Quantity label="Member stiffness km" value={result.km} dimension="stiffness" />
      <Quantity label="Joint factor C" value={result.c} dimension="dimensionless" />
      <Quantity label="Nominal preload" value={result.preloadNominal} dimension="force" />
      <Quantity label="Minimum preload" value={result.preloadMin} dimension="force" note="Separation and slip" />
      <Quantity label="Maximum preload" value={result.preloadMax} dimension="force" note="Bolt stress" />
      <p className="text-xs text-muted">{result.interaction} Shear plus tension is that check. A slip-critical joint still has to pass the friction slip factor; prying does not add shear.</p>
      {teeOn && prying ? (
        <>
          <Quantity label="Available tension with prying" value={prying.available} dimension="force" note={`Q ${prying.q.toFixed(3)}`} />
          <Quantity label="Prying force at that limit" value={prying.prying} dimension="force" />
          <Quantity label="Thickness with no prying" value={prying.criticalThickness} dimension="length" note={`α′ ${prying.alpha.toFixed(2)}`} />
        </>
      ) : null}
      {teeOn && teeError ? <Callout tone="warn">{teeError}</Callout> : null}
      {result.dowel ? (
        <>
          <Quantity label="Dowel shear" value={result.dowel.shearStress} dimension="pressure" note={`n ${cell(result.dowel.shearFactor)} on 0.577 Sy`} />
          <Quantity label="Dowel bearing" value={result.dowel.bearingStress} dimension="pressure" note={`n ${cell(result.dowel.bearingFactor)}`} />
        </>
      ) : null}
      {result.skipped?.includes('thermal range') ? <p className="text-xs text-muted">Thermal preload: Not evaluated (input off).</p> : null}
      {result.thermal ? (
        <>
          <p className="text-xs text-muted">
            Preload is lowest at a {temperatureChange(result.thermal.lowest.temperature)} change ({(result.thermal.lowest.preload / 1000).toFixed(2)} kN) and highest at a {temperatureChange(result.thermal.highest.temperature)} change ({(result.thermal.highest.preload / 1000).toFixed(2)} kN). Peak preload stress on the tensile area is {(result.thermal.peakStress / 1e6).toFixed(0)} MPa.
            {result.governing ? ` Separation and slip use ${temperatureChange(result.governing.separationAt)} (${(result.preloadMin / 1000).toFixed(2)} kN). Bolt stress uses ${temperatureChange(result.governing.stressAt)} (${(result.preloadMax / 1000).toFixed(2)} kN).` : ''}
          </p>
          <ThermalCurve points={result.thermal.points} />
        </>
      ) : null}
      {bolt ? (
        <>
          <p className="text-sm font-medium">Critical bolt {bolt.id}</p>
          <Quantity label="Tensile load" value={bolt.tensile} dimension="force" />
          <Quantity label="Shear load" value={bolt.shear} dimension="force" />
          <SafetyBadge sf={bolt.yieldFactor} target={bolt.yieldFactor / (bolt.yieldMargin + 1)} label="yield, combined" />
          <SafetyBadge sf={bolt.ultimateFactor} target={bolt.ultimateFactor / (bolt.ultimateMargin + 1)} label="ultimate, combined" />
          {Number.isFinite(bolt.separationFactor) ? (
            <SafetyBadge sf={bolt.separationFactor} target={bolt.separationFactor / (bolt.separationMargin + 1)} label="separation" />
          ) : (
            <p className="text-xs text-muted">No separating load on this bolt.</p>
          )}
          {result.skipped?.includes('fatigue') ? <p className="text-xs text-muted">Fatigue: Not evaluated (input off).</p> : Number.isFinite(bolt.fatigueFactor) ? (
            <SafetyBadge sf={bolt.fatigueFactor} target={bolt.fatigueFactor / (bolt.fatigueMargin + 1)} label="Goodman fatigue" />
          ) : (
            <p className="text-xs text-muted">No axial cycle, so Goodman does not apply.</p>
          )}
        </>
      ) : null}
    </>
  )
}

function BoltTable({ result }: { result: JointResult }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left text-sm">
        <caption className="px-3 py-2 text-left text-xs text-muted">The critical bolt is marked. Margins are n/FS − 1.</caption>
        <thead className="text-[11px] tracking-wide text-muted uppercase">
          <tr>
            {['Bolt', 'x mm', 'y mm', 'Tension', 'Shear', 'Sep. MS', 'Yield MS', 'Ult. MS', 'Slip n', 'Bearing n', 'Fatigue n', 'Strip in', 'Strip ex'].map((heading) => (
              <th key={heading} className="px-2 py-2 font-medium whitespace-nowrap">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.bolts.map((bolt) => (
            <tr key={bolt.id} className={bolt.critical ? 'bg-fail/10' : 'border-t border-line'}>
              <th className="px-2 py-1.5 text-left font-medium whitespace-nowrap" scope="row">
                {bolt.id}
                {bolt.critical ? ' · critical' : ''}
              </th>
              <td className="num px-2 py-1.5">{(bolt.x * 1000).toFixed(1)}</td>
              <td className="num px-2 py-1.5">{(bolt.y * 1000).toFixed(1)}</td>
              <td className="num px-2 py-1.5 whitespace-nowrap">{(bolt.tensile / 1000).toFixed(2)} kN</td>
              <td className="num px-2 py-1.5 whitespace-nowrap">{(bolt.shear / 1000).toFixed(2)} kN</td>
              <td className="num px-2 py-1.5">{cell(bolt.separationMargin)}</td>
              <td className="num px-2 py-1.5">{cell(bolt.yieldMargin)}</td>
              <td className="num px-2 py-1.5">{cell(bolt.ultimateMargin)}</td>
              <td className="num px-2 py-1.5">{cell(bolt.slipFactor)}</td>
              <td className="num px-2 py-1.5">{cell(bolt.bearingFactor)}</td>
              <td className="num px-2 py-1.5">{cell(bolt.fatigueFactor)}</td>
              <td className="num px-2 py-1.5">{cell(bolt.internalStripFactor)}</td>
              <td className="num px-2 py-1.5">{cell(bolt.externalStripFactor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function cell(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  return value.toFixed(2)
}

function loadPoint(values: Record<string, string>): { x: number; y: number } | null {
  try {
    return { x: parseToSi(values.loadX ?? '', 'length').si, y: parseToSi(values.loadY ?? '', 'length').si }
  } catch {
    return null
  }
}

function marginTone(margin: number): string {
  if (!Number.isFinite(margin)) return 'var(--pass)'
  if (margin >= 0) return 'var(--pass)'
  if (margin >= -0.1) return 'var(--warn)'
  return 'var(--fail)'
}

function worstMargin(bolt: JointResult['bolts'][number]): number {
  const values = [bolt.yieldMargin, bolt.ultimateMargin, bolt.separationMargin, bolt.slipMargin].filter((value) => Number.isFinite(value))
  return values.length ? Math.min(...values) : 0
}

function PatternPlot({
  bolts,
  centroid,
  load,
  criticalId,
}: {
  bolts: JointResult['bolts']
  centroid: { x: number; y: number }
  load: { x: number; y: number } | null
  criticalId: string
}) {
  const xs = bolts.map((bolt) => bolt.x)
  const ys = bolts.map((bolt) => bolt.y)
  xs.push(centroid.x)
  ys.push(centroid.y)
  if (load) {
    xs.push(load.x)
    ys.push(load.y)
  }
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const span = Math.max(maxX - minX, maxY - minY, 0.02)
  const pad = span * 0.18
  const x0 = (minX + maxX) / 2 - span / 2 - pad
  const y0 = (minY + maxY) / 2 - span / 2 - pad
  const size = span + pad * 2
  const width = 280
  const sx = (x: number) => ((x - x0) / size) * width
  const sy = (y: number) => width - ((y - y0) / size) * width
  return (
    <>
    <svg viewBox={`0 0 ${width} ${width}`} className="w-full rounded-lg border border-line bg-panel" role="img" aria-label={`Bolt pattern. Critical bolt ${criticalId}.`}>
      <title>Bolt pattern, centroid, and load point</title>
      {bolts.map((bolt) => {
        const margin = worstMargin(bolt)
        const label = `${bolt.id}, shear ${(bolt.shear / 1000).toFixed(2)} kN, margin ${cell(margin)}`
        return (
          <g key={bolt.id} tabIndex={0} role="img" aria-label={label} className="outline-none focus:outline focus:outline-2 focus:outline-offset-2">
            <title>{label}</title>
            <circle cx={sx(bolt.x)} cy={sy(bolt.y)} r={bolt.id === criticalId ? 9 : 6} fill={marginTone(margin)} stroke={bolt.id === criticalId ? 'var(--ink)' : 'none'} strokeWidth="1.5" />
            <text x={sx(bolt.x) + 10} y={sy(bolt.y) - 2} fill="var(--ink)" fontSize="10">{bolt.id}</text>
            <text x={sx(bolt.x) + 10} y={sy(bolt.y) + 10} fill="var(--muted)" fontSize="9">{(bolt.shear / 1000).toFixed(1)} kN</text>
          </g>
        )
      })}
      <path d={`M ${sx(centroid.x) - 8} ${sy(centroid.y)} H ${sx(centroid.x) + 8} M ${sx(centroid.x)} ${sy(centroid.y) - 8} V ${sy(centroid.y) + 8}`} stroke="var(--ink)" strokeWidth="1.5" />
      <text x={sx(centroid.x) + 8} y={sy(centroid.y) - 8} fill="var(--muted)" fontSize="10">centroid</text>
      {load ? (
        <g>
          <path d={`M ${sx(load.x)} ${sy(load.y) - 8} L ${sx(load.x) + 7} ${sy(load.y)} L ${sx(load.x)} ${sy(load.y) + 8} L ${sx(load.x) - 7} ${sy(load.y)} Z`} fill="none" stroke="var(--accent)" strokeWidth="1.5" />
          <text x={sx(load.x) + 10} y={sy(load.y) + 4} fill="var(--accent)" fontSize="10">load</text>
        </g>
      ) : null}
    </svg>
    <ul className="mt-2 flex flex-wrap gap-3 text-xs text-muted" aria-label="Margin colors">
      <li><span className="mr-1 inline-block h-2 w-2 rounded-full bg-pass" /> Margin at least 0</li>
      <li><span className="mr-1 inline-block h-2 w-2 rounded-full bg-warn" /> Within 0.1 under</li>
      <li><span className="mr-1 inline-block h-2 w-2 rounded-full bg-fail" /> Further under</li>
    </ul>
    </>
  )
}

function PreloadBand({ min, nominal, max }: { min: number; nominal: number; max: number }) {
  const low = Math.min(min, nominal, max)
  const high = Math.max(min, nominal, max, low + 1)
  const pos = (value: number) => ((value - low) / (high - low)) * 100
  return (
    <div className="mt-3">
      <p className="text-xs text-muted">Preload band. Minimum is used for separation and slip. Maximum is used for bolt stress.</p>
      <div className="relative mt-2 h-3 rounded bg-panel-2" role="img" aria-label={`Preload from ${(min / 1000).toFixed(1)} to ${(max / 1000).toFixed(1)} kilonewtons, nominal ${(nominal / 1000).toFixed(1)}`}>
        <div className="absolute top-0 h-3 rounded bg-accent/50" style={{ left: `${pos(min)}%`, width: `${Math.max(2, pos(max) - pos(min))}%` }} />
        <div className="absolute top-0 h-3 w-0.5 bg-ink" style={{ left: `${pos(nominal)}%` }} />
      </div>
    </div>
  )
}

function JointCompare({ presets }: { presets: { id: string; name: string; inputs: Record<string, string>; summary: string }[] }) {
  const [picked, setPicked] = useState<string[]>([])
  const chosen = presets.filter((preset) => picked.includes(preset.id)).slice(0, 3)
  const metrics = chosen.length >= 2 ? compareJointResults(chosen) : []
  const different = chosen.length >= 2 ? compareColumns(chosen).filter((row) => row.different).slice(0, 6) : []
  return (
    <div className="space-y-2 rounded-lg border border-line bg-panel-2/60 p-3">
      <p className="text-sm font-medium">Compare saved joints</p>
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <CheckField
            key={preset.id}
            info={fieldNote('joint.compare')}
            label={preset.name}
            checked={picked.includes(preset.id)}
            onChange={(on) => {
              setPicked((current) => {
                if (!on) return current.filter((id) => id !== preset.id)
                return current.length >= 3 ? current : [...current, preset.id]
              })
            }}
          />
        ))}
      </div>
      {metrics.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Computed joint results and the difference from the first joint</caption>
            <thead>
              <tr>
                <th className="px-2 py-1 text-xs text-muted">Result</th>
                {chosen.map((column) => <th key={column.id} className="px-2 py-1 text-xs text-muted">{column.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {metrics.map((row) => (
                <tr key={row.key}>
                  <th className="px-2 py-1 text-left font-medium" scope="row">{row.label}{row.unit ? ` (${row.unit})` : ''}</th>
                  {row.values.map((value, index) => (
                    <td key={chosen[index]?.id ?? index} className={`num px-2 py-1 ${row.worst === index ? 'bg-fail/15' : ''}`}>
                      {value}{row.deltas[index] ? ` Δ ${row.deltas[index]}` : ''}{row.worst === index ? ' worst' : ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-xs text-muted">Pick two or three presets. Margins highlight the worst value. Deltas are from the first joint.</p>}
      {different.length ? <p className="text-xs text-muted">Inputs that differ: {different.map((row) => row.key).join(', ')}.</p> : null}
    </div>
  )
}

function PresetBar({
  presets,
  onSave,
  onLoad,
  onRename,
  onDuplicate,
  onDelete,
}: {
  presets: { id: string; name: string }[]
  onSave: () => void
  onLoad: (id: string) => void
  onRename: (id: string) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}) {
  const [id, setId] = useState('')
  return (
    <div className="space-y-2 rounded-lg border border-line bg-panel-2/60 p-3">
      <p className="text-sm font-medium">Named joints</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={onSave}>Save preset</Button>
        <CellSelect info={fieldNote('joint.preset')} label="Saved joints" className="h-8 max-w-xs" value={id} onChange={(event) => setId(event.target.value)}>
          <option value="">{presets.length ? 'Choose a preset' : 'No presets yet'}</option>
          {presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
        </CellSelect>
        <Button variant="secondary" size="sm" onClick={() => id && onLoad(id)}>Load</Button>
        <Button variant="secondary" size="sm" onClick={() => id && onRename(id)}>Rename</Button>
        <Button variant="secondary" size="sm" onClick={() => id && onDuplicate(id)}>Duplicate</Button>
        <Button variant="secondary" size="sm" onClick={() => id && onDelete(id)}>Delete</Button>
      </div>
    </div>
  )
}

function jointPacket(name: string, inputs: Record<string, string>, summary: string, result: JointResult): ReportDocument {
  return {
    meta: { project: name, author: '', revision: '', date: new Date().toISOString().slice(0, 10), notes: 'First-pass bolted joint. Confirm the fastener specification. Scatter is either a K range or α_A, not both.' },
    sections: [
      { id: 'inputs', title: 'Inputs', body: Object.entries(inputs).filter(([, value]) => value.trim()).map(([key, value]) => `${key}: ${value}`) },
      {
        id: 'results',
        title: 'Results',
        body: [summary],
        figure: {
          kind: 'bolts',
          bolts: result.bolts.map((bolt) => ({
            id: bolt.id,
            x: bolt.x * 1000,
            y: bolt.y * 1000,
            tone: worstMargin(bolt) >= 0 ? 'pass' : worstMargin(bolt) >= -0.1 ? 'warn' : 'fail',
            label: `${bolt.id} ${(bolt.shear / 1000).toFixed(1)} kN`,
          })),
        },
      },
      { id: 'assumptions', title: 'Assumptions', body: [
        'Cone stiffness, Shigley Chapter 8. Minimum preload for separation and slip. Maximum preload for bolt stress.',
        'Interaction (σ/Sy)² + (τ/(Sy/√3))² = 1/n², distortion-energy.',
        'Scatter is one model. A K range replaces α_A. VDI 2230 α_A already includes friction scatter.',
        'When a temperature range is entered, separation and slip use its lowest preload and bolt stress uses its highest. The single temperature change is not added as well.',
      ] },
    ],
  }
}

function temperatureChange(kelvin: number): string {
  const rounded = Math.round(kelvin * 10) / 10
  return `${rounded > 0 ? '+' : ''}${rounded} °C`
}

function ThermalCurve({ points }: { points: { temperature: number; preload: number }[] }) {
  const temperatures = points.map((point) => point.temperature)
  const loads = points.map((point) => point.preload)
  const minT = Math.min(...temperatures)
  const maxT = Math.max(...temperatures)
  const minF = Math.min(...loads)
  const maxF = Math.max(...loads)
  const x = (temperature: number) => 16 + ((temperature - minT) / (maxT - minT || 1)) * 200
  const y = (preload: number) => 70 - ((preload - minF) / (maxF - minF || 1)) * 54
  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${x(point.temperature).toFixed(1)} ${y(point.preload).toFixed(1)}`).join(' ')
  return (
    <figure>
      <svg viewBox="0 0 230 84" role="img" aria-label="Preload versus temperature change" className="w-full max-w-sm">
        <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <figcaption className="text-xs text-muted">Preload versus temperature change from the install temperature, in °C.</figcaption>
    </figure>
  )
}

function CoordinateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId()
  const errorId = `${id}-error`
  const message = coordinateError(value)
  useReportValidity(id, message)
  return (
    <div>
      <FieldLabel htmlFor={id} info={<InfoTip {...fieldNote('joint.coordinates')} />}>Bolt coordinates, millimetres</FieldLabel>
      <textarea
        id={id}
        className="mt-1 min-h-28 w-full rounded-md border border-line bg-panel px-2.5 py-2 font-mono text-sm text-ink outline-none focus-visible:border-accent-2"
        value={value}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={message != null}
        aria-describedby={message ? errorId : undefined}
      />
      {message ? <p id={errorId} className="mt-1 text-xs text-fail">{message}</p> : <p className="mt-1 text-xs text-muted">One bolt per line, x then y. The origin is yours.</p>}
    </div>
  )
}

function isDraft(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.values(value).every((entry) => typeof entry === 'string')
}
