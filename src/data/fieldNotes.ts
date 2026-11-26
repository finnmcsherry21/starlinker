import type { FigureKind, InfoTipContent } from '@/components/InfoTip'
import { EQUATIONS } from '@/data/equations'
import { labelNote } from '@/data/labelNotes'
import { JOINT_TIP } from '@/modules/calculators/jointTips'
import { FIELD_DEFS } from '@/data/registeredFields'

export type RegisteredInput = {
  id: string
  title: string
  body: string
  units: string
  typical: string
  figure: FigureKind
}

const rows: RegisteredInput[] = []

function add(id: string, tip: InfoTipContent) {
  if (rows.some((row) => row.id === id)) throw new Error(`Duplicate input note ${id}`)
  rows.push({ id, title: tip.title, body: tip.body, units: tip.units, typical: tip.typical, figure: tip.figure })
}

const DIMENSION_UNITS: Record<string, string> = {
  length: 'mm',
  force: 'N',
  pressure: 'MPa',
  torque: 'N·m',
  angle: 'degrees',
  time: 's',
  mass: 'kg',
  area: 'mm²',
  dimensionless: '1',
  cte: '1/K',
  frequency: 'Hz',
  angularVelocity: 'rad/s',
  power: 'W',
  stiffness: 'N/m',
  secondMoment: 'mm⁴',
  massMoment: 'kg·m²',
  density: 'kg/m³',
  linearDensity: 'kg/m',
  acceleration: 'm/s²',
  speed: 'm/s',
  deltaTemp: 'K',
}

for (const def of FIELD_DEFS) add(def.id, labelNote(def.label))

for (const [key, tip] of Object.entries(JOINT_TIP)) add(`joint.${key}`, tip)

for (const equation of EQUATIONS) {
  const generic = equation.generic
  if (!generic) continue
  for (const input of generic.inputs) {
    const variable = equation.variables.find((entry) => entry.symbol === input.symbol)
    const meaning = variable?.meaning ?? variable?.name ?? input.name
    add(`eq.${equation.id}.${input.id}`, {
      title: input.name,
      body: `${input.name} (${input.symbol}) is ${meaning}. It is an input to ${equation.title}.`,
      units: DIMENSION_UNITS[input.dimension] ?? 'n/a',
      typical: `The card opens at ${input.defaultValue}.`,
      figure: 'generic',
    })
  }
  const output = generic.outputs[0]
  if (output) {
    add(`eq.${equation.id}.target`, {
      title: `Target ${output.name}`,
      body: `The ${output.name} (${output.symbol}) you want. One input is solved so the equation matches this value.`,
      units: DIMENSION_UNITS[output.dimension] ?? 'n/a',
      typical: 'Use the metric unit the result is shown in.',
      figure: 'generic',
    })
  }
}

const PROJECT_LABELS = [
  'bom.description', 'bom.part', 'bom.vendor', 'bom.qty', 'bom.cost', 'bom.mass', 'bom.material', 'bom.process', 'bom.parent', 'bom.source', 'bom.import',
  'fmea.view', 'fmea.item', 'fmea.mode', 'fmea.effect', 'fmea.cause', 'fmea.controls', 'fmea.action', 'fmea.owner', 'fmea.severity', 'fmea.occurrence', 'fmea.detection', 'fmea.plan', 'fmea.stack', 'fmea.cpk', 'fmea.status',
  'risk.title', 'risk.detail', 'risk.impact', 'risk.status', 'risk.owner',
  'todo.title', 'todo.group', 'todo.done', 'todo.revisit',
  'gantt.start', 'gantt.holidays', 'gantt.name', 'gantt.duration', 'gantt.milestone', 'gantt.predecessor', 'gantt.type', 'gantt.lag',
  'stack.study', 'stack.name', 'stack.unit', 'stack.governing', 'stack.cpk', 'stack.linkCpk', 'stack.linkFmea', 'stack.contributor', 'stack.direction', 'stack.nominal', 'stack.plus', 'stack.minus',
  'cpk.name', 'cpk.lsl', 'cpk.usl', 'cpk.target', 'cpk.limit', 'cpk.data', 'cpk.groups',
  'fai.characteristic', 'fai.spec', 'fai.actual', 'fai.gauge', 'fai.result',
  'process.material', 'process.geometry', 'process.duty', 'process.qty', 'process.tolerance',
  'project.new', 'project.name', 'project.author', 'project.revision', 'project.notes',
  'library.search', 'library.kind', 'library.tag', 'library.recordKind', 'library.title', 'library.summary', 'library.lessons', 'library.tags', 'library.file',
  'materials.compare',
  'custom.fastenerName', 'custom.nominal', 'custom.pitch', 'custom.area', 'custom.proof', 'custom.fy', 'custom.fu',
  'custom.materialName', 'custom.modulus', 'custom.expansion', 'custom.yield', 'custom.ultimate', 'custom.density',
  'report.section',
  'check.mark', 'check.note',
  'units.expression', 'units.target',
  'takt.solve', 'takt.target', 'takt.oee', 'takt.available', 'takt.demand', 'takt.planned', 'takt.run', 'takt.ideal', 'takt.measured', 'takt.total', 'takt.good',
  'section.shape',
  'joint.coordinates', 'joint.savedMaterial', 'joint.library', 'joint.preset', 'joint.compare', 'joint.name',
  'gdt.datum', 'fixture.point', 'equations.search', 'calculators.search', 'materials.search',
  'mech.why', 'poka.answer', 'poka.sensor',   'ppap.item', 'safety.note', 'import.mode', 'import.file',
] as const

const PROJECT_NOTE: Record<(typeof PROJECT_LABELS)[number], string> = {
  'bom.description': 'BOM description',
  'bom.part': 'Part number',
  'bom.vendor': 'Vendor',
  'bom.qty': 'BOM quantity',
  'bom.cost': 'Unit cost',
  'bom.mass': 'Mass each',
  'bom.material': 'BOM material',
  'bom.process': 'BOM process',
  'bom.parent': 'Parent assembly',
  'bom.source': 'Make or buy',
  'bom.import': 'Import CSV',
  'fmea.view': 'PFMEA view',
  'fmea.item': 'Item',
  'fmea.mode': 'Failure mode',
  'fmea.effect': 'Effect',
  'fmea.cause': 'Cause',
  'fmea.controls': 'Controls',
  'fmea.action': 'PFMEA action',
  'fmea.owner': 'Owner',
  'fmea.severity': 'Severity',
  'fmea.occurrence': 'Occurrence',
  'fmea.detection': 'Detection',
  'fmea.plan': 'Control plan',
  'fmea.stack': 'Linked stack',
  'fmea.cpk': 'Linked Cpk',
  'fmea.status': 'PFMEA status',
  'risk.title': 'Risk title',
  'risk.detail': 'Risk detail',
  'risk.impact': 'Impact',
  'risk.status': 'Risk status',
  'risk.owner': 'Owner',
  'todo.title': 'To-do',
  'todo.group': 'Group',
  'todo.done': 'Done',
  'todo.revisit': 'Revisit',
  'gantt.start': 'Schedule start',
  'gantt.holidays': 'Holidays',
  'gantt.name': 'Task name',
  'gantt.duration': 'Duration',
  'gantt.milestone': 'Milestone',
  'gantt.predecessor': 'Predecessor',
  'gantt.type': 'Dependency type',
  'gantt.lag': 'Lag days',
  'stack.study': 'Stack study',
  'stack.name': 'Stack name',
  'stack.unit': 'Stack unit',
  'stack.governing': 'Governing',
  'stack.cpk': 'Assumed Cpk',
  'stack.linkCpk': 'Linked capability',
  'stack.linkFmea': 'Linked failure',
  'stack.contributor': 'Contributor',
  'stack.direction': 'Direction',
  'stack.nominal': 'Nominal size',
  'stack.plus': 'Plus tolerance',
  'stack.minus': 'Minus tolerance',
  'cpk.name': 'Capability name',
  'cpk.lsl': 'LSL',
  'cpk.usl': 'USL',
  'cpk.target': 'Capability target',
  'cpk.limit': 'Cpk limit',
  'cpk.data': 'Measurements',
  'cpk.groups': 'Subgroups',
  'fai.characteristic': 'Buyoff characteristic',
  'fai.spec': 'Spec',
  'fai.actual': 'Actual',
  'fai.gauge': 'Gauge',
  'fai.result': 'Buyoff result',
  'process.material': 'Process material',
  'process.geometry': 'Process geometry',
  'process.duty': 'Duty',
  'process.qty': 'Process quantity',
  'process.tolerance': 'Process tolerance',
  'project.new': 'New project name',
  'project.name': 'Project name',
  'project.author': 'Author',
  'project.revision': 'Revision',
  'project.notes': 'Project notes',
  'library.search': 'Library search',
  'library.kind': 'Library kind',
  'library.tag': 'Library tag',
  'library.recordKind': 'Record kind',
  'library.title': 'Record title',
  'library.summary': 'Summary',
  'library.lessons': 'Lessons',
  'library.tags': 'Tags',
  'library.file': 'Attachment',
  'materials.compare': 'Compare materials',
  'custom.fastenerName': 'Fastener name',
  'custom.nominal': 'Fastener nominal',
  'custom.pitch': 'Fastener pitch',
  'custom.area': 'Tensile area',
  'custom.proof': 'Proof',
  'custom.fy': 'Fastener yield',
  'custom.fu': 'Fastener ultimate',
  'custom.materialName': 'Custom material name',
  'custom.modulus': 'Custom modulus',
  'custom.expansion': 'Custom expansion',
  'custom.yield': 'Custom yield',
  'custom.ultimate': 'Custom ultimate',
  'custom.density': 'Custom density',
  'report.section': 'Include in report',
  'check.mark': 'Review mark',
  'check.note': 'Review note',
  'units.expression': 'Unit expression',
  'units.target': 'Convert result to',
  'takt.solve': 'Takt solve',
  'takt.target': 'Target takt seconds',
  'takt.oee': 'Target OEE',
  'takt.available': 'Available minutes',
  'takt.demand': 'Demand count',
  'takt.planned': 'Planned minutes',
  'takt.run': 'Run minutes',
  'takt.ideal': 'Ideal cycle',
  'takt.measured': 'Measured cycle',
  'takt.total': 'Total count',
  'takt.good': 'Good count',
  'section.shape': 'Section shape',
  'joint.coordinates': 'Bolt coordinates',
  'joint.savedMaterial': 'Saved layer material',
  'joint.library': 'Load library joint',
  'joint.preset': 'Saved joint preset',
  'joint.compare': 'Compare joint',
  'joint.name': 'Joint name',
  'gdt.datum': 'Datum',
  'fixture.point': 'Locator point',
  'equations.search': 'Search equations',
  'calculators.search': 'Calculator filter',
  'materials.search': 'Search materials',
  'mech.why': 'Why this mechanism',
  'poka.answer': 'Poka-yoke answer',
  'poka.sensor': 'Sensor backup',
  'ppap.item': 'PPAP item',
  'safety.note': 'Residual risk',
  'import.mode': 'Import mode',
  'import.file': 'Backup file',
}

for (const id of PROJECT_LABELS) add(id, labelNote(PROJECT_NOTE[id]))

export function fieldNote(id: string): InfoTipContent {
  const found = rows.find((row) => row.id === id)
  if (!found) throw new Error(`No info note for ${id}`)
  return { title: found.title, body: found.body, units: found.units, typical: found.typical, figure: found.figure }
}

export function registeredInputs(): readonly RegisteredInput[] {
  return rows
}
