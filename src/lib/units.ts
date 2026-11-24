import {
  absDependencies,
  acosDependencies,
  addDependencies,
  asinDependencies,
  atan2Dependencies,
  atanDependencies,
  cbrtDependencies,
  ceilDependencies,
  cosDependencies,
  coshDependencies,
  create,
  createUnitDependencies,
  cubeDependencies,
  divideDependencies,
  expDependencies,
  floorDependencies,
  hypotDependencies,
  log10Dependencies,
  logDependencies,
  maxDependencies,
  minDependencies,
  modDependencies,
  multiplyDependencies,
  nthRootDependencies,
  parseDependencies,
  piDependencies,
  powDependencies,
  roundDependencies,
  signDependencies,
  sinDependencies,
  sinhDependencies,
  sqrtDependencies,
  squareDependencies,
  subtractDependencies,
  tanDependencies,
  tanhDependencies,
  typeOfDependencies,
  typedDependencies,
  unaryMinusDependencies,
  unaryPlusDependencies,
  unitDependencies,
  type MathNode,
  type Unit,
} from 'mathjs'

/**
 * Unit conversion and the arithmetic the shop fields actually use.
 * The full mathjs build is several hundred kilobytes of matrix and algebra code this notebook never calls.
 */
const math = create({
  ...typedDependencies,
  ...parseDependencies,
  ...typeOfDependencies,
  ...unitDependencies,
  ...createUnitDependencies,
  ...addDependencies,
  ...subtractDependencies,
  ...multiplyDependencies,
  ...divideDependencies,
  ...powDependencies,
  ...modDependencies,
  ...unaryMinusDependencies,
  ...unaryPlusDependencies,
  ...absDependencies,
  ...sqrtDependencies,
  ...cbrtDependencies,
  ...squareDependencies,
  ...cubeDependencies,
  ...logDependencies,
  ...log10Dependencies,
  ...expDependencies,
  ...sinDependencies,
  ...cosDependencies,
  ...tanDependencies,
  ...asinDependencies,
  ...acosDependencies,
  ...atanDependencies,
  ...atan2Dependencies,
  ...sinhDependencies,
  ...coshDependencies,
  ...tanhDependencies,
  ...minDependencies,
  ...maxDependencies,
  ...ceilDependencies,
  ...floorDependencies,
  ...roundDependencies,
  ...nthRootDependencies,
  ...hypotDependencies,
  ...signDependencies,
  ...piDependencies,
})

function ensureUnit(name: string, definition: string) {
  try {
    math.evaluate(`1 ${name}`)
  } catch {
    math.createUnit(name, definition)
  }
}

ensureUnit('ksi', '1000 psi')
ensureUnit('Msi', '1000000 psi')
ensureUnit('ppm', '1e-6')
// One revolution per minute. mathjs treats a cycle as 2π radians.
ensureUnit('rpm', '1 cycle/min')

const ALLOWED_NODES = new Set([
  'OperatorNode',
  'ParenthesisNode',
  'ConstantNode',
  'SymbolNode',
  'FunctionNode',
])

const ALLOWED_FUNCTIONS = new Set([
  'sqrt',
  'cbrt',
  'square',
  'cube',
  'abs',
  'log',
  'log10',
  'exp',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'min',
  'max',
  'ceil',
  'floor',
  'round',
  'pow',
  'nthRoot',
  'hypot',
  'sign',
])

const BLOCKED_SYMBOLS = new Set([
  'import',
  'createUnit',
  'evaluate',
  'parse',
  'compile',
  'simplify',
  'derivative',
  'resolve',
  'reviver',
  'chain',
  'config',
])

const ALLOWED_OPERATORS = new Set(['+', '-', '*', '/', '^', '%'])

export type Dimension =
  | 'length'
  | 'area'
  | 'force'
  | 'mass'
  | 'time'
  | 'pressure'
  | 'torque'
  | 'secondMoment'
  | 'sectionModulus'
  | 'angle'
  | 'angularVelocity'
  | 'speed'
  | 'acceleration'
  | 'density'
  | 'massMoment'
  | 'stiffness'
  | 'frequency'
  | 'power'
  | 'cte'
  | 'deltaTemp'
  | 'thermalConductivity'
  | 'dimensionless'
  | 'forcePerLength'
  | 'linearDensity'
  | 'perLength'

const SI_UNIT: Record<Exclude<Dimension, 'deltaTemp' | 'angularVelocity' | 'dimensionless'>, string> = {
  length: 'm',
  area: 'm^2',
  force: 'N',
  mass: 'kg',
  time: 's',
  pressure: 'Pa',
  torque: 'N m',
  secondMoment: 'm^4',
  sectionModulus: 'm^3',
  angle: 'rad',
  speed: 'm/s',
  acceleration: 'm/s^2',
  density: 'kg/m^3',
  massMoment: 'kg m^2',
  stiffness: 'N/m',
  frequency: 'Hz',
  power: 'W',
  cte: 'K^-1',
  thermalConductivity: 'W/(m K)',
  forcePerLength: 'N/m',
  linearDensity: 'kg/m',
  perLength: 'm^-1',
}

const DIMENSION_NAMES = [
  'mass',
  'length',
  'time',
  'current',
  'temperature',
  'luminosity',
  'amount',
  'angle',
  'bit',
]

const FRIENDLY: Record<string, string> = {
  '0,1,0,0,0,0,0,0,0': 'length',
  '0,2,0,0,0,0,0,0,0': 'area',
  '0,3,0,0,0,0,0,0,0': 'volume or section modulus',
  '0,4,0,0,0,0,0,0,0': 'second moment of area',
  '0,-1,0,0,0,0,0,0,0': 'per length',
  '1,0,0,0,0,0,0,0,0': 'mass',
  '1,-3,0,0,0,0,0,0,0': 'density',
  '1,-1,0,0,0,0,0,0,0': 'linear density',
  '1,1,-2,0,0,0,0,0,0': 'force',
  '1,0,-2,0,0,0,0,0,0': 'force per length, or stiffness',
  '1,-1,-2,0,0,0,0,0,0': 'pressure or stress',
  '1,2,-2,0,0,0,0,0,0': 'torque or energy',
  '1,2,-2,0,0,0,0,0,0,0': 'torque or energy',
  '0,0,-1,0,0,0,0,0,0': 'frequency or revolutions',
  '0,0,-1,0,0,0,0,1,0': 'angular velocity',
  '0,1,-1,0,0,0,0,0,0': 'speed',
  '0,1,-2,0,0,0,0,0,0': 'acceleration',
  '1,2,0,0,0,0,0,0,0': 'mass moment of inertia',
  '1,1,-3,0,-1,0,0,0,0': 'thermal conductivity',
  '0,0,0,0,-1,0,0,0,0': 'per temperature',
  '0,0,0,0,0,0,0,1,0': 'angle',
  '1,2,-3,0,0,0,0,0,0': 'power',
}

export type EvalResult = {
  value: number | Unit
  siText: string
  dimensions: number[]
  dimensionText: string
  friendly: string | null
}

function isUnit(value: unknown): value is Unit {
  return math.typeOf(value) === 'Unit'
}

function dimensionsOf(unit: Unit): number[] {
  const raw = (unit as Unit & { dimensions?: number[] }).dimensions
  return raw ? [...raw] : []
}

export function dimensionKey(dims: number[]): string {
  return dims.join(',')
}

export function describeDimensions(dims: number[]): string {
  if (dims.length === 0 || dims.every((entry) => entry === 0)) return 'dimensionless'
  const parts: string[] = []
  dims.forEach((power, index) => {
    if (power === 0) return
    const name = DIMENSION_NAMES[index] ?? `dim${index}`
    parts.push(power === 1 ? name : `${name}^${power}`)
  })
  return parts.join(' · ')
}

function assertSafe(node: MathNode) {
  if (!ALLOWED_NODES.has(node.type)) {
    throw new Error(`That syntax is not allowed (${node.type}).`)
  }
  if (node.type === 'OperatorNode') {
    const op = (node as MathNode & { op: string }).op
    if (!ALLOWED_OPERATORS.has(op)) throw new Error(`Operator ${op} is not allowed.`)
  }
  if (node.type === 'FunctionNode') {
    const fn = node as MathNode & { fn?: { name?: string }; name?: string }
    const name = fn.fn?.name ?? fn.name ?? ''
    if (!ALLOWED_FUNCTIONS.has(name)) throw new Error(`Function ${name || 'unknown'} is not allowed.`)
  }
  if (node.type === 'SymbolNode') {
    const name = (node as MathNode & { name?: string }).name ?? ''
    if (BLOCKED_SYMBOLS.has(name)) throw new Error(`${name} is not allowed.`)
  }
  node.forEach((child) => assertSafe(child))
}

export function safeEvaluate(expression: string): number | Unit {
  const trimmed = expression.trim()
  if (!trimmed) throw new Error('Enter an expression.')
  if (trimmed.length > 500) throw new Error('Expression is too long.')
  const node = math.parse(trimmed)
  assertSafe(node)
  const value: unknown = node.evaluate()
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Result is not finite.')
    return value
  }
  if (isUnit(value)) return value
  throw new Error('Expression did not return a number or a unit.')
}

export function evaluateExpression(expression: string): EvalResult {
  const value = safeEvaluate(expression)
  if (typeof value === 'number') {
    return {
      value,
      siText: String(value),
      dimensions: [],
      dimensionText: 'dimensionless',
      friendly: 'dimensionless',
    }
  }
  const si = value.toSI()
  const dimensions = dimensionsOf(value)
  const key = dimensionKey(dimensions)
  return {
    value,
    siText: si.toString(),
    dimensions,
    dimensionText: describeDimensions(dimensions),
    friendly: FRIENDLY[key] ?? null,
  }
}

function parseDeltaTemp(input: string): number {
  const normalized = input
    .trim()
    .replaceAll('°', ' deg')
    .replaceAll('º', ' deg')
    .replace(/\s+/g, ' ')
  const match = normalized.match(
    /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(K|deg\s*C|degC|C|deg\s*F|degF|F|deltaK|deltaC|deltaF)$/i,
  )
  if (!match) {
    throw new Error('Use a temperature change such as 50 K, 50 degC, or 90 degF.')
  }
  const magnitude = Number(match[1])
  const unit = match[2].toLowerCase().replace(/\s+/g, '')
  if (unit === 'k' || unit === 'deltak' || unit === 'degc' || unit === 'c' || unit === 'deltac') {
    return magnitude
  }
  return (magnitude * 5) / 9
}

function asUnit(value: number | Unit, expected: string): number {
  if (typeof value === 'number') {
    throw new Error(`Add a unit. Expected ${expected}.`)
  }
  try {
    return value.to(expected).toNumber()
  } catch {
    throw new Error(`Incompatible units. Expected ${expected}.`)
  }
}

export type ParsedQuantity = {
  si: number
  note?: string
}

export function parseToSi(input: string, dimension: Dimension): ParsedQuantity {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('Enter a value.')

  if (dimension === 'deltaTemp') {
    return { si: parseDeltaTemp(trimmed) }
  }

  const value = safeEvaluate(trimmed)

  if (dimension === 'dimensionless') {
    if (typeof value === 'number') return { si: value }
    const dims = dimensionsOf(value)
    if (dims.every((entry) => entry === 0)) return { si: value.toNumber() }
    throw new Error(`Expected a number or percent, got ${describeDimensions(dims)}.`)
  }

  if (dimension === 'angularVelocity') {
    if (typeof value === 'number') {
      throw new Error('Add a unit: rpm, rad/s, or Hz. Hz means revolutions per second.')
    }
    const dims = dimensionsOf(value)
    const angle = dims[7] ?? 0
    const time = dims[2] ?? 0
    if (angle === 0 && time !== 0) {
      const hz = value.to('Hz').toNumber()
      return { si: hz * 2 * Math.PI, note: 'Hz taken as revolutions per second, not radians' }
    }
    try {
      return { si: value.to('rad/s').toNumber() }
    } catch {
      throw new Error('Expected rpm, rad/s, deg/s, or Hz (revolutions per second).')
    }
  }

  return { si: asUnit(value, SI_UNIT[dimension]) }
}

export function fromSi(value: number, siUnit: string, displayUnit: string): number {
  return math.unit(value, siUnit).to(displayUnit).toNumber()
}

export function tryFromSi(value: number, siUnit: string, displayUnit: string): number | null {
  try {
    return fromSi(value, siUnit, displayUnit)
  } catch {
    return null
  }
}

export function convertExpression(expression: string, targetUnit: string): number {
  const value = safeEvaluate(expression)
  if (typeof value === 'number') {
    if (targetUnit.trim() === '' || targetUnit.trim() === '1') return value
    throw new Error('That result is dimensionless. Leave the target unit blank.')
  }
  return value.to(targetUnit.trim()).toNumber()
}
