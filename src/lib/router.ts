import type { CalculatorId } from '@/data/catalog'

export type RouteName =
  | 'equations'
  | 'materials'
  | 'units'
  | 'projects'
  | 'bom'
  | 'stack'
  | 'cpk'
  | 'fai'
  | 'process'
  | 'fmea'
  | 'tracker'
  | 'takt'
  | 'checks'
  | 'report'
  | 'library'
  | 'suppliers'

export type Route =
  | { name: Exclude<RouteName, 'equations' | 'materials' | 'suppliers'> }
  | { name: 'equations'; equationId?: string }
  | { name: 'materials'; materialId?: string }
  | { name: 'suppliers'; category?: string }
  | { name: 'calculators'; calc: CalculatorId | null; params: Record<string, string> }

const PAGES = new Set<RouteName>([
  'equations',
  'materials',
  'units',
  'projects',
  'bom',
  'stack',
  'cpk',
  'fai',
  'process',
  'fmea',
  'tracker',
  'takt',
  'checks',
  'report',
  'library',
  'suppliers',
])

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/projects'
  const [path, query = ''] = raw.split('?')
  const parts = path.split('/').filter(Boolean)
  const params = Object.fromEntries(new URLSearchParams(query))
  const head = parts[0]
  if (head === 'equations') return { name: 'equations', equationId: params.eq || undefined }
  if (head === 'materials') return { name: 'materials', materialId: params.id || undefined }
  if (head === 'suppliers') return { name: 'suppliers', category: params.category }
  if (head && PAGES.has(head as RouteName)) return { name: head as Exclude<RouteName, 'equations' | 'materials'> }
  if (head === 'calculators') {
    return { name: 'calculators', calc: (parts[1] as CalculatorId | undefined) ?? null, params }
  }
  return { name: 'calculators', calc: null, params: {} }
}

/** Other pages stay closed until a project is selected. The picker itself stays open. */
export function gatedRoute(route: Route, hasProject: boolean): { route: Route; blocked: boolean } {
  if (hasProject || route.name === 'projects') return { route, blocked: false }
  return { route: { name: 'projects' }, blocked: true }
}

export function href(route: Route): string {
  if (route.name === 'calculators') {
    const query = new URLSearchParams(route.params).toString()
    const base = route.calc ? `#/calculators/${route.calc}` : '#/calculators'
    return query ? `${base}?${query}` : base
  }
  if (route.name === 'suppliers' && route.category) return `#/suppliers?category=${encodeURIComponent(route.category)}`
  if (route.name === 'equations' && route.equationId) return `#/equations?eq=${encodeURIComponent(route.equationId)}`
  if (route.name === 'materials' && route.materialId) return `#/materials?id=${encodeURIComponent(route.materialId)}`
  return `#/${route.name}`
}
