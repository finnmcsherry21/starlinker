/** A small expression tree. The printed substitution and the number come from the same tree. */

export type Expr =
  | { op: 'n'; v: number; u: string }
  | { op: 'mul'; xs: Expr[] }
  | { op: 'add'; xs: Expr[] }
  | { op: 'sub'; a: Expr; b: Expr }
  | { op: 'div'; a: Expr; b: Expr }
  | { op: 'pow'; a: Expr; e: number }
  | { op: 'sqrt'; a: Expr }
  | { op: 'neg'; a: Expr }
  | { op: 'exp'; a: Expr }

export function n(v: number, u = '1'): Expr {
  return { op: 'n', v, u }
}
export function mul(...xs: Expr[]): Expr {
  return { op: 'mul', xs }
}
export function add(...xs: Expr[]): Expr {
  return { op: 'add', xs }
}
export function sub(a: Expr, b: Expr): Expr {
  return { op: 'sub', a, b }
}
export function div(a: Expr, b: Expr): Expr {
  return { op: 'div', a, b }
}
export function pow(a: Expr, e: number): Expr {
  return { op: 'pow', a, e }
}
export function sqrt(a: Expr): Expr {
  return { op: 'sqrt', a }
}
export function neg(a: Expr): Expr {
  return { op: 'neg', a }
}
export function exp(a: Expr): Expr {
  return { op: 'exp', a }
}

export function evaluate(expr: Expr): number {
  switch (expr.op) {
    case 'n':
      return expr.v
    case 'mul':
      return expr.xs.reduce((product, item) => product * evaluate(item), 1)
    case 'add':
      return expr.xs.reduce((sum, item) => sum + evaluate(item), 0)
    case 'sub':
      return evaluate(expr.a) - evaluate(expr.b)
    case 'div':
      return evaluate(expr.a) / evaluate(expr.b)
    case 'pow':
      return evaluate(expr.a) ** expr.e
    case 'sqrt':
      return Math.sqrt(evaluate(expr.a))
    case 'neg':
      return -evaluate(expr.a)
    case 'exp':
      return Math.exp(evaluate(expr.a))
    default:
      return Number.NaN
  }
}

/** Stable text for a substituted number. Tests look for this exact spelling. */
export function leafText(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (value === 0) return '0'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 10000 || abs < 0.001) return sign + abs.toExponential(3).replace('e+', 'e')
  return sign + Number(abs.toPrecision(4)).toString()
}

export function leaves(expr: Expr): Array<{ v: number; u: string }> {
  switch (expr.op) {
    case 'n':
      return [{ v: expr.v, u: expr.u }]
    case 'mul':
    case 'add':
      return expr.xs.flatMap(leaves)
    case 'sub':
    case 'div':
      return [...leaves(expr.a), ...leaves(expr.b)]
    case 'pow':
    case 'sqrt':
    case 'neg':
    case 'exp':
      return leaves(expr.a)
    default:
      return []
  }
}

function atom(expr: Expr): string {
  if (expr.op === 'n') {
    const unit = expr.u && expr.u !== '1' ? ` ${expr.u}` : ''
    return `${leafText(expr.v)}${unit}`
  }
  if (expr.op === 'neg') return `-${wrap(expr.a)}`
  if (expr.op === 'sqrt') return `sqrt(${formatExpr(expr.a)})`
  if (expr.op === 'exp') return `exp(${formatExpr(expr.a)})`
  if (expr.op === 'pow') return `${wrap(expr.a)}^${leafText(expr.e)}`
  return `(${formatExpr(expr)})`
}

function wrap(expr: Expr): string {
  if (expr.op === 'add' || expr.op === 'sub' || expr.op === 'div' || expr.op === 'mul') return `(${formatExpr(expr)})`
  return atom(expr)
}

export function formatExpr(expr: Expr): string {
  switch (expr.op) {
    case 'n':
    case 'neg':
    case 'sqrt':
    case 'exp':
    case 'pow':
      return atom(expr)
    case 'mul':
      return expr.xs.map((item) => (item.op === 'add' || item.op === 'sub' ? `(${formatExpr(item)})` : atom(item))).join(' × ')
    case 'add':
      return expr.xs.map((item) => formatExpr(item)).join(' + ')
    case 'sub':
      return `${formatExpr(expr.a)} − ${expr.b.op === 'add' || expr.b.op === 'sub' ? `(${formatExpr(expr.b)})` : formatExpr(expr.b)}`
    case 'div':
      return `${wrap(expr.a)} / ${wrap(expr.b)}`
    default:
      return ''
  }
}
