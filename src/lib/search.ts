import { CALCULATORS, type CalculatorId } from '@/data/catalog'
import { EQUATIONS } from '@/data/equations'
import { FAMILY_LABEL, MATERIALS } from '@/data/materials'
import { type Route, type RouteName } from '@/lib/router'

export const SEARCH_GROUPS = ['Calculators', 'Equations', 'Materials', 'Project pages'] as const
export type SearchGroup = (typeof SEARCH_GROUPS)[number]

export type SearchHit = {
  id: string
  group: SearchGroup
  title: string
  description: string
  route: Route
}

type Indexed = SearchHit & {
  text: string
  tokens: string[]
  titleTokens: Set<string>
}

const GREEK: Record<string, string> = {
  σ: 'sigma',
  δ: 'delta',
  Δ: 'delta',
  τ: 'tau',
  μ: 'mu',
  ν: 'nu',
  α: 'alpha',
  β: 'beta',
  θ: 'theta',
  ω: 'omega',
  ε: 'epsilon',
}

/** Whole-query synonyms. The original words still match on their own. */
const SYNONYMS: Record<string, string[]> = {
  torque: ['bolt torque', 'nut factor'],
  buckling: ['column buckling', 'euler column'],
  interference: ['press fit', 'shrink fit'],
  life: ['bearing l10', 'l10'],
  sigma: ['axial stress', 'normal stress'],
  deflection: ['beam deflection'],
  preload: ['bolt preload', 'nut factor'],
  k: ['nut factor'],
  l10: ['bearing life'],
  'press fit': ['interference'],
  column: ['buckling'],
  fmea: ['pfmea'],
  gantt: ['tracker schedule'],
  oee: ['takt'],
  dowel: ['locating pin', 'diamond pin'],
  'locating pin': ['diamond pin', 'dowel'],
  'diamond pin': ['relieved pin', 'locating pin'],
  'relieved pin': ['diamond pin'],
  '2 pin locating': ['locating pin', 'diamond pin'],
  'spur gear': ['lewis', 'tooth bending', 'hertz'],
  lewis: ['tooth bending', 'spur gear'],
  pitting: ['contact stress', 'hertz'],
  'tooth bending': ['lewis', 'spur gear'],
  'contact stress': ['hertz', 'pitting'],
  'motion profile': ['motor sizing', 'rms torque'],
  'rms torque': ['motor sizing', 'motion profile'],
  'inertia ratio': ['motor sizing'],
  sizing: ['motor sizing'],
  'timing belt': ['belt', 'htd', 'gt2'],
  'roller chain': ['chain', 'sprocket'],
  'v belt': ['vbelt', 'belt'],
  htd: ['timing belt'],
  gt2: ['timing belt'],
  'sheet metal': ['bend allowance', 'k factor', 'gauge', 'press brake'],
  'k factor': ['sheet metal', 'bend allowance'],
  'bend allowance': ['sheet metal', 'flat pattern'],
  gauge: ['sheet metal'],
  prying: ['bolted joint', 'tee', 'flange'],
  'gear train': ['gearbox', 'reduction', 'idler', 'compound'],
  gearbox: ['gear train', 'reduction'],
  reduction: ['gear train', 'gearbox'],
  idler: ['gear train'],
  compound: ['gear train'],
}

const CALCULATOR_KEYWORDS: Record<CalculatorId, string[]> = {
  beam: ['deflection', 'bending', 'cantilever', 'moment', 'span', 'stiffness'],
  section: ['inertia', 'second moment', 'area', 'tube', 'extrusion', 'torsion'],
  stress: ['von mises', 'sigma', 'combined stress', 'axial', 'bending', 'shear'],
  buckling: ['buckling', 'euler', 'column', 'slender', 'johnson', 'k factor'],
  thermal: ['expansion', 'cte', 'growth', 'temperature', 'mismatch'],
  bolts: ['torque', 'preload', 'nut factor', 'k', 'thread', 'proof', 'bolt torque'],
  joint: ['preload', 'torque', 'bolt', 'vdi', 'eccentric', 'clamp', 'k', 'nut factor', 'prying', 'tee', 'flange'],
  spring: ['wahl', 'rate', 'coil', 'spring'],
  pneumatic: ['cylinder', 'bore', 'air', 'force'],
  motor: ['motor', 'servo', 'stepper', 'motion profile', 'rms torque', 'inertia ratio', 'sizing', 'torque', 'inertia', 'rms'],
  bearing: ['life', 'l10', 'iso 281', 'rail', 'bearing'],
  ballscrew: ['life', 'l10', 'lead', 'critical speed', 'dn', 'screw'],
  drive: ['belt', 'gear', 'ratio', 'pulley'],
  spur: ['gear', 'spur gear', 'lewis', 'hertz', 'contact stress', 'pitting', 'tooth bending', 'module', 'velocity factor'],
  train: ['gear train', 'gearbox', 'reduction', 'ratio', 'idler', 'compound', 'mesh', 'center distance'],
  beltdrive: ['belt', 'chain', 'timing belt', 'v belt', 'vbelt', 'roller chain', 'htd', 'gt2', 'sprocket', 'pulley'],
  sheet: ['sheet metal', 'bend allowance', 'k factor', 'gauge', 'press brake', 'flat pattern', 'hem'],
  frequency: ['natural frequency', 'resonance', 'hz', 'mode'],
  fits: ['iso 286', 'clearance', 'h7', 'tolerance', 'fit'],
  press: ['interference', 'press fit', 'shrink fit', 'hoop', 'assembly'],
  shaft: ['goodman', 'marin', 'key', 'fatigue', 'shaft'],
  kt: ['stress concentration', 'fillet', 'kt', 'kf', 'notch'],
  weld: ['fillet', 'throat', 'adhesive', 'weld'],
  pattern: ['eccentric', 'tap drill', 'bolt pattern'],
  plate: ['plate', 'pressure', 'rectangular'],
  hertz: ['contact stress', 'sphere', 'hertz'],
  air: ['compressor', 'consumption', 'free air'],
  vacuum: ['cup', 'suction', 'vacuum', 'grip'],
  budget: ['abbe', 'error budget', 'rss'],
  fixture: ['3-2-1', 'clamp', 'locator', 'diamond pin', 'nest'],
  locating: ['dowel', 'locating pin', 'diamond pin', 'relieved pin', '2-pin locating', 'land width', 'float'],
  safety: ['iso 13849', 'plr', 'lug', 'hazard'],
  niosh: ['lift', 'lifting index', 'ergonomics', 'niosh'],
  balance: ['line balance', 'takt', 'station'],
  cost: ['make or buy', 'cost', 'shop rate'],
  gage: ['grr', 'gage r and r', 'msa'],
  finish: ['ra', 'roughness', 'hardness'],
  gdt: ['gdt', 'gd and t', 'mmc', 'position', 'datum'],
  mohr: ['mohr', 'principal stress', 'sigma'],
  frame: ['beam element', 'stiffness', 'frame'],
  fracture: ['crack', 'paris', 'stress intensity'],
  stock: ['tube', 'mass per length', 'stock'],
  worksheets: ['index', 'turntable', 'arm'],
  mechanisms: ['toggle', 'four-bar', 'cam', 'gripper'],
  robot: ['payload', 'reach', 'cobot'],
  carrier: ['cable', 'drag chain', 'carrier'],
  piping: ['pressure drop', 'darcy', 'air line'],
  cabinet: ['heat', 'enclosure', 'cabinet'],
  poka: ['poka-yoke', 'mistake proof'],
  cli: ['composite lift', 'niosh'],
  weibull: ['reliability', 'b10', 'weibull', 'life'],
  doe: ['design of experiments', 'factor'],
  smed: ['changeover', 'setup'],
  ppap: ['ppap', 'warrant'],
  equation: ['formula', 'equation'],
}

const PAGES: Array<{ id: string; title: string; description: string; route: RouteName | 'calculators'; terms: string[] }> = [
  { id: 'page-calculators', title: 'Calculators', description: 'Every shop check, grouped by what it is for.', route: 'calculators', terms: ['calculator', 'calc', 'check'] },
  { id: 'page-equations', title: 'Equations', description: 'The relations behind the calculators, with each symbol named.', route: 'equations', terms: ['equation', 'formula', 'symbol'] },
  { id: 'page-materials', title: 'Materials', description: 'Modulus, strength, density, and expansion for the built-in alloys.', route: 'materials', terms: ['material', 'alloy', 'modulus'] },
  { id: 'page-units', title: 'Units', description: 'Evaluate an expression and convert the result.', route: 'units', terms: ['unit', 'convert', 'psi', 'mpa'] },
  { id: 'page-process', title: 'Process advisor', description: 'A first ranking of how to make a low-quantity tool part.', route: 'process', terms: ['process', 'mill', 'weldment', 'manufacturing'] },
  { id: 'page-bom', title: 'BOM', description: 'Line items, cost, and mass for this project.', route: 'bom', terms: ['bom', 'bill of materials', 'cost', 'weight', 'mass'] },
  { id: 'page-stack', title: 'Stack-up', description: 'Worst-case and RSS tolerance stack for one closed loop.', route: 'stack', terms: ['stack', 'stack-up', 'tolerance', 'rss', 'worst case'] },
  { id: 'page-cpk', title: 'Cpk', description: 'Capability from a list of measurements.', route: 'cpk', terms: ['cpk', 'capability', 'spc', 'cp'] },
  { id: 'page-fmea', title: 'PFMEA', description: 'Failure modes scored with the 2019 action-priority table.', route: 'fmea', terms: ['pfmea', 'fmea', 'risk', 'rpn', 'action priority'] },
  { id: 'page-fai', title: 'Buyoff', description: 'Characteristics to measure on the first machine.', route: 'fai', terms: ['buyoff', 'fai', 'first article'] },
  { id: 'page-tracker', title: 'Tracker', description: 'To-dos and a working-day Gantt for this project.', route: 'tracker', terms: ['tracker', 'gantt', 'todo', 'schedule', 'to-do'] },
  { id: 'page-takt', title: 'Takt and OEE', description: 'Available time, demand, and availability × performance × quality.', route: 'takt', terms: ['takt', 'oee', 'cycle time'] },
  { id: 'page-checks', title: 'Design review', description: 'Safety, structure, motion, and buyoff checklists.', route: 'checks', terms: ['checklist', 'design review', 'review'] },
  { id: 'page-report', title: 'Report', description: 'The project packet as HTML, Markdown, PDF, or Excel.', route: 'report', terms: ['report', 'pdf', 'packet'] },
  { id: 'page-library', title: 'Work library', description: 'Notes, machines, and templates stored in this browser.', route: 'library', terms: ['library', 'template', 'note'] },
  { id: 'page-projects', title: 'Projects', description: 'Choose or create the machine this notebook belongs to.', route: 'projects', terms: ['project', 'switch project'] },
  { id: 'page-suppliers', title: 'Supplier guide', description: 'Public catalogs for springs, motors, cylinders, extrusion, bearings, belts, and fixture parts, with an editorial quality and price read.', route: 'suppliers', terms: ['supplier', 'vendor', 'source', 'buy', 'mcmaster', 'misumi', 'catalog'] },
]

export function normalizeSearch(value: string): string {
  let text = value.toLowerCase()
  for (const [glyph, word] of Object.entries(GREEK)) text = text.replaceAll(glyph, ` ${word} `)
  return text.replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function tokensOf(value: string): string[] {
  const normalized = normalizeSearch(value)
  return normalized ? normalized.split(' ') : []
}

function pageRoute(name: RouteName | 'calculators'): Route {
  if (name === 'calculators') return { name: 'calculators', calc: null, params: {} }
  if (name === 'equations') return { name: 'equations' }
  if (name === 'materials') return { name: 'materials' }
  if (name === 'suppliers') return { name: 'suppliers' }
  return { name }
}

function indexRecord(hit: SearchHit, parts: string[], title: string): Indexed {
  const titleTokens = new Set(tokensOf(title))
  const tokens = [...new Set(parts.flatMap(tokensOf))]
  return { ...hit, text: tokens.join(' '), tokens, titleTokens }
}

function buildIndex(): Indexed[] {
  const calculators = CALCULATORS.map((calculator) =>
    indexRecord(
      {
        id: calculator.id,
        group: 'Calculators',
        title: calculator.title,
        description: calculator.summary,
        route: { name: 'calculators', calc: calculator.id, params: {} },
      },
      [calculator.title, calculator.group, calculator.summary, ...CALCULATOR_KEYWORDS[calculator.id]],
      calculator.title,
    ),
  )
  const equations = EQUATIONS.map((equation) => {
    const symbols = equation.variables.flatMap((variable) => [variable.symbol, variable.name, variable.meaning ?? ''])
    const description = `${equation.topic}. ${equation.keywords.slice(0, 4).join(', ') || equation.assumptions[0] || ''}`.replace(/\s+/g, ' ').trim()
    return indexRecord(
      {
        id: equation.id,
        group: 'Equations',
        title: equation.title,
        description,
        route: { name: 'equations', equationId: equation.id },
      },
      [equation.title, equation.topic, ...equation.keywords, ...symbols],
      equation.title,
    )
  })
  const materials = MATERIALS.map((material) =>
    indexRecord(
      {
        id: material.id,
        group: 'Materials',
        title: material.name,
        description: `${FAMILY_LABEL[material.family]} · ${material.condition}`,
        route: { name: 'materials', materialId: material.id },
      },
      [material.name, material.condition, FAMILY_LABEL[material.family], material.notes],
      material.name,
    ),
  )
  const pages = PAGES.map((page) =>
    indexRecord(
      {
        id: page.id,
        group: 'Project pages',
        title: page.title,
        description: page.description,
        route: pageRoute(page.route),
      },
      [page.title, page.description, ...page.terms],
      page.title,
    ),
  )
  return [...calculators, ...equations, ...materials, ...pages]
}

const INDEX = buildIndex()

export function searchIndex(): SearchHit[] {
  return INDEX.map(({ id, group, title, description, route }) => ({ id, group, title, description, route }))
}

function levenshtein(left: string, right: string): number {
  if (left === right) return 0
  if (Math.abs(left.length - right.length) > 2) return 3
  const row = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let i = 1; i <= left.length; i++) {
    let previous = row[0]
    row[0] = i
    for (let j = 1; j <= right.length; j++) {
      const current = row[j]
      const cost = left[i - 1] === right[j - 1] ? 0 : 1
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + cost)
      previous = current
    }
  }
  return row[right.length]
}

function tokenScore(query: string, token: string, inTitle: boolean): number {
  if (query === token) return inTitle ? 100 : 82
  if (query.length < 3) return 0
  if (token.startsWith(query)) return inTitle ? 74 : 60
  if (query.length >= 4 && token.includes(query)) return inTitle ? 68 : 54
  const limit = query.length >= 8 ? 2 : query.length >= 5 ? 1 : 0
  if (limit === 0 || Math.abs(query.length - token.length) > limit) return 0
  const distance = levenshtein(query, token)
  if (distance > 0 && distance <= limit) return (inTitle ? 58 : 46) - distance * 8
  return 0
}

function scoreVariant(variant: string, record: Indexed): number {
  if (variant.length >= 3 && normalizeSearch(record.title).includes(variant)) return 120
  if (variant.length >= 3 && record.text.includes(variant)) return 92
  const pieces = variant.split(' ').filter(Boolean)
  if (pieces.length === 0) return 0
  let total = 0
  for (const piece of pieces) {
    let best = 0
    for (const token of record.tokens) best = Math.max(best, tokenScore(piece, token, record.titleTokens.has(token)))
    if (best === 0) return 0
    total += best
  }
  return total / pieces.length
}

function scoreRecord(query: string, record: Indexed): number {
  const normalized = normalizeSearch(query)
  if (!normalized) return 0
  const variants = [normalized, ...(SYNONYMS[normalized] ?? []).map(normalizeSearch)]
  return Math.max(...variants.map((variant) => scoreVariant(variant, record)))
}

export function searchBench(query: string): Array<SearchHit & { score: number }> {
  const ranked = INDEX
    .map((record) => ({ record, score: scoreRecord(query, record) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.record.title.localeCompare(b.record.title) || a.record.id.localeCompare(b.record.id))
  return ranked.map(({ record, score }) => ({
    id: record.id,
    group: record.group,
    title: record.title,
    description: record.description,
    route: record.route,
    score,
  }))
}

export function searchGrouped(query: string, perGroup = 7): Array<{ group: SearchGroup; hits: SearchHit[] }> {
  const hits = searchBench(query)
  return SEARCH_GROUPS
    .map((group) => ({ group, hits: hits.filter((hit) => hit.group === group).slice(0, perGroup) }))
    .filter((entry) => entry.hits.length > 0)
}

export function highlightParts(text: string, query: string): Array<{ text: string; hit: boolean }> {
  const needle = normalizeSearch(query).split(' ')[0] ?? ''
  if (needle.length < 2) return [{ text, hit: false }]
  const raw = text.toLowerCase()
  const found = raw.indexOf(needle)
  if (found >= 0) {
    return [
      { text: text.slice(0, found), hit: false },
      { text: text.slice(found, found + needle.length), hit: true },
      { text: text.slice(found + needle.length), hit: false },
    ].filter((part) => part.text)
  }
  const words = text.split(/(\s+)/)
  let best = -1
  let bestScore = 0
  words.forEach((word, index) => {
    const token = normalizeSearch(word)
    if (!token) return
    const score = tokenScore(needle, token, true)
    if (score > bestScore) {
      bestScore = score
      best = index
    }
  })
  if (best < 0) return [{ text, hit: false }]
  return words.map((word, index) => ({ text: word, hit: index === best }))
}
