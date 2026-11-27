import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { MaterialField } from '@/components/MaterialField'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { materialById, ultimatePa, yieldPa } from '@/data/materials'
import { useDraft } from '@/hooks/useDraft'
import {
  GRADES,
  NUT_FACTORS,
  THREADS,
  nominalMeters,
  nutFactorFromTorque,
  preloadFromTorque,
  tensileStressArea,
  threadEngagement,
  torqueFromPreload,
} from '@/lib/bolts'
import { formatSf } from '@/lib/format'
import { safetyFactor } from '@/lib/stress'
import { attempt, read } from '@/modules/calculators/read'
import { useApp } from '@/state/useApp'

const EXAMPLE: Record<string, string> = {
  thread: 'm8',
  grade: '10.9',
  mode: 'target',
  percent: '75%',
  torque: '25 N m',
  k: '0.2',
  engagement: '16 mm',
  member: 'al-6061-t6',
  policy: 'reusable',
}

export function BoltCalc() {
  const { values, set, replace } = useDraft('bolts', EXAMPLE)
  const { go } = useApp()
  const result = useMemo(
    () =>
      attempt(() => {
        const thread = THREADS.find((entry) => entry.id === values.thread)
        const grade = GRADES.find((entry) => entry.id === values.grade)
        const member = materialById(values.member)
        if (!thread || !grade || !member) throw new Error('Pick a thread, a grade, and a tapped material.')
        const diameter = nominalMeters(thread)
        const area = tensileStressArea(thread)
        const proof = grade.proof(diameter)
        const proofLoad = proof * area
        const fraction = read(values, 'percent', 'dimensionless', 'Preload fraction')
        const enteredTorque = read(values, 'torque', 'torque', 'Torque')
        const enteredK = read(values, 'k', 'dimensionless', 'Nut factor')
        const preload =
          values.mode === 'torque'
            ? preloadFromTorque(enteredTorque, enteredK, diameter)
            : fraction * proofLoad
        const nut = values.mode === 'nut-factor' ? nutFactorFromTorque(enteredTorque, preload, diameter) : enteredK
        const torque = values.mode === 'torque' || values.mode === 'nut-factor' ? enteredTorque : torqueFromPreload(preload, nut, diameter)
        const memberYield = yieldPa(member)
        const memberUltimate = ultimatePa(member)
        if (memberYield == null || memberUltimate == null) {
          throw new Error(`${member.name} has no strength on file for a strip check.`)
        }
        const strip = threadEngagement({
          diameter,
          length: read(values, 'engagement', 'length', 'Engagement'),
          tensileArea: area,
          boltUltimate: grade.ultimate(diameter),
          memberYield,
          memberUltimate,
          preload,
        })
        const policy = values.policy === 'permanent' ? 0.9 : 0.75
        return { thread, grade, member, diameter, area, proofLoad, preload, torque, strip, policy, nut }
      }),
    [values],
  )

  const system = THREADS.find((thread) => thread.id === values.thread)?.system ?? 'metric'

  return (
    <CalculatorShell
      calculatorId="bolts"
      kicker="Hardware"
      title="Bolts and threads"
      latex={String.raw`T=KFd`}
      assumptions={[
        'K is a nut factor, not a friction coefficient. Dry steel is about 0.20. Oil is about 0.15. A critical joint needs a measured K.',
        'Reusable preload is taken as 75% of proof, permanent as 90%, following the usual Shigley recommendation.',
        'Thread shear area is 0.5 π d Le. Ultimate shear is 0.5 Sut. That lines up with about one diameter of equal-strength engagement. It is not an ASME tolerance-stack area.',
      ]}
      summary={
        result.ok
          ? `${result.value.thread.label}, preload ${formatSf(result.value.preload)} N, torque ${formatSf(result.value.torque)} N·m.`
          : ''
      }
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Preload" value={result.value.preload} dimension="force" />
            {values.mode === 'nut-factor' ? <Quantity label="Solved nut factor" value={result.value.nut} dimension="dimensionless" /> : null}
            <Quantity label="Torque" value={result.value.torque} dimension="torque" note={`K = ${result.value.nut.toPrecision(4)}`} />
            <Quantity label="Proof load" value={result.value.proofLoad} dimension="force" />
            <Quantity label="Tensile stress area" value={result.value.area} dimension="area" />
            <Quantity label="Percent of proof" value={result.value.preload / result.value.proofLoad} dimension="dimensionless" />
            <SafetyBadge
              sf={safetyFactor(result.value.proofLoad, result.value.preload)}
              target={1}
              label="against proof load"
            />
            <SafetyBadge
              sf={result.value.policy / (result.value.preload / result.value.proofLoad)}
              target={1}
              label={`against the ${result.value.policy === 0.9 ? '90% permanent' : '75% reusable'} preload`}
            />
            <Quantity label="Engagement to develop the bolt" value={result.value.strip.lengthToDevelopBolt} dimension="length" />
            <SafetyBadge
              sf={
                readLength(values.engagement) / result.value.strip.lengthToDevelopBolt
              }
              target={1}
              label="engagement against the length that develops the bolt at ultimate"
            />
            <Quantity label="Strip load at yield" value={result.value.strip.yieldCapacity} dimension="force" note={`SF ${formatSf(result.value.strip.yieldFactor)}`} />
            <p className="text-xs text-muted">{result.value.grade.note}</p>
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => replace(EXAMPLE)}>Reset example</Button>
        <Button variant="secondary" size="sm" onClick={() => go({ name: 'suppliers', category: 'fasteners' })}>Fastener suppliers</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("boltcalc.0")} label="Thread" value={values.thread} onChange={(thread) => {
          const next = THREADS.find((entry) => entry.id === thread)
          const patch: Record<string, string> = { ...values, thread }
          if (next && !GRADES.some((grade) => grade.id === values.grade && (grade.system === next.system || grade.system === 'both'))) {
            patch.grade = next.system === 'metric' ? '10.9' : 'sae-8'
          }
          replace(patch)
        }}>
          <optgroup label="Metric coarse">
            {THREADS.filter((thread) => thread.system === 'metric').map((thread) => (
              <option key={thread.id} value={thread.id}>{thread.label}</option>
            ))}
          </optgroup>
          <optgroup label="UNC">
            {THREADS.filter((thread) => thread.system === 'inch').map((thread) => (
              <option key={thread.id} value={thread.id}>{thread.label}</option>
            ))}
          </optgroup>
        </SelectField>
        <SelectField info={fieldNote("boltcalc.1")} label="Grade" value={values.grade} onChange={(grade) => set('grade', grade)}>
          {GRADES.filter((grade) => grade.system === system || grade.system === 'both').map((grade) => (
            <option key={grade.id} value={grade.id}>{grade.label}</option>
          ))}
        </SelectField>
        <SelectField info={fieldNote("boltcalc.2")} label="Solve for" value={values.mode} onChange={(mode) => set('mode', mode)}>
          <option value="target">Torque, from a preload fraction</option>
          <option value="torque">Preload, from a torque</option>
          <option value="nut-factor">Nut factor K, from torque and preload</option>
        </SelectField>
        <SelectField info={fieldNote("boltcalc.3")} label="Joint use" value={values.policy} onChange={(policy) => set('policy', policy)}>
          <option value="reusable">Reusable, 75% of proof</option>
          <option value="permanent">Permanent, 90% of proof</option>
        </SelectField>
        <UnitField info={fieldNote("boltcalc.4")} label="Preload fraction" dimension="dimensionless" value={values.percent} onChange={(value) => set('percent', value)} hint="75% or 0.75. Used in target mode." />
        <UnitField info={fieldNote("boltcalc.5")} label="Torque" dimension="torque" value={values.torque} onChange={(value) => set('torque', value)} hint="Used when the known input is torque." />
        <SelectField info={fieldNote("boltcalc.6")} label="Nut factor preset" value={String(NUT_FACTORS.find((entry) => entry.k === Number(values.k))?.k ?? 'custom')} onChange={(preset) => {
          if (preset !== 'custom') set('k', preset)
        }}>
          {NUT_FACTORS.map((entry) => (
            <option key={entry.id} value={String(entry.k)}>{entry.label} · K = {entry.k}</option>
          ))}
          <option value="custom">Custom, edit the field</option>
        </SelectField>
        <UnitField info={fieldNote("boltcalc.7")} label="Nut factor K" dimension="dimensionless" value={values.k} onChange={(value) => set('k', value)} />
        <UnitField info={fieldNote("boltcalc.8")} label="Thread engagement" symbol="Le" dimension="length" value={values.engagement} onChange={(value) => set('engagement', value)} />
      </div>
      <MaterialField info={fieldNote("boltcalc.9")} label="Tapped material" value={values.member} onChange={(id) => set('member', id)} />
      <p className="text-xs text-muted">
        {NUT_FACTORS.find((entry) => entry.k === Number(values.k))?.note ?? 'Custom K. Write down how you got it.'} Rule of thumb beside the calculated length: about 1 diameter in steel, about 2 in aluminum.
      </p>
    </CalculatorShell>
  )
}

function readLength(value: string): number {
  try {
    return read({ engagement: value }, 'engagement', 'length', 'Engagement')
  } catch {
    return Number.NaN
  }
}
