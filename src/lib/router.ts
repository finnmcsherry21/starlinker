import type { CalculatorId } from '@/data/catalog'

export type Route =
  | { name: 'equations' }
  | { name: 'materials' }
  | { name: 'units' }
  | { name: 'projects' }
  | { name: 'later'; id: string }
  | { name: 'calculators'; calc: CalculatorId | null; params: Record<string, string> }

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/calculators'
  const [path, query = ''] = raw.split('?')
  const parts = path.split('/').filter(Boolean)
  const params = Object.fromEntries(new URLSearchParams(query))
  const head = parts[0]
  if (head === 'equations') return { name: 'equations' }
  if (head === 'materials') return { name: 'materials' }
  if (head === 'units') return { name: 'units' }
  if (head === 'projects') return { name: 'projects' }
  if (head === 'later') return { name: 'later', id: parts[1] || 'bom' }
  if (head === 'calculators') {
    return { name: 'calculators', calc: (parts[1] as CalculatorId | undefined) ?? null, params }
  }
  return { name: 'calculators', calc: null, params: {} }
}

export function href(route: Route): string {
  switch (route.name) {
    case 'equations':
      return '#/equations'
    case 'materials':
      return '#/materials'
    case 'units':
      return '#/units'
    case 'projects':
      return '#/projects'
    case 'later':
      return `#/later/${route.id}`
    case 'calculators': {
      const query = new URLSearchParams(route.params).toString()
      const base = route.calc ? `#/calculators/${route.calc}` : '#/calculators'
      return query ? `${base}?${query}` : base
    }
  }
}
