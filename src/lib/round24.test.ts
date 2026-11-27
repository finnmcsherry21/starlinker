import { describe, expect, it } from 'vitest'
import { SUPPLIER_CATEGORIES, SUPPLIERS, leadRank, suppliersIn, supplierValue } from '@/data/suppliers'
import { searchBench } from '@/lib/search'

describe('supplier guide', () => {
  it('gives every supplier a live-shaped link, a category, both ratings, and a rubric note', () => {
    expect(SUPPLIER_CATEGORIES.length).toBeGreaterThanOrEqual(17)
    expect(SUPPLIERS.length).toBeGreaterThanOrEqual(60)
    const categories = new Set(SUPPLIER_CATEGORIES.map((entry) => entry.id))
    for (const supplier of SUPPLIERS) {
      expect(supplier.url.startsWith('https://'), supplier.id).toBe(true)
      expect(supplier.url.includes(' '), supplier.id).toBe(false)
      expect(categories.has(supplier.category), supplier.id).toBe(true)
      expect(supplier.quality, supplier.id).toBeGreaterThanOrEqual(1)
      expect(supplier.quality, supplier.id).toBeLessThanOrEqual(5)
      expect(supplier.price, supplier.id).toBeGreaterThanOrEqual(1)
      expect(supplier.price, supplier.id).toBeLessThanOrEqual(5)
      expect(supplier.rubric.length, supplier.id).toBeGreaterThan(24)
      expect(supplier.bestFor.length, supplier.id).toBeGreaterThan(8)
    }
    for (const category of SUPPLIER_CATEGORIES) {
      const rows = suppliersIn(category.id)
      expect(rows.length, category.id).toBeGreaterThanOrEqual(3)
      expect(rows.length, category.id).toBeLessThanOrEqual(8)
    }
  })

  it('filters to one category and sorts by price, lead, and value', () => {
    const springs = suppliersIn('springs')
    expect(springs.every((supplier) => supplier.category === 'springs')).toBe(true)
    const byPrice = [...springs].sort((a, b) => a.price - b.price)
    expect(byPrice[0]?.price).toBeLessThanOrEqual(byPrice[byPrice.length - 1]?.price ?? 5)
    const byLead = [...springs].sort((a, b) => leadRank(a.lead) - leadRank(b.lead))
    expect(leadRank(byLead[0]?.lead ?? 'quote')).toBeLessThanOrEqual(leadRank(byLead[byLead.length - 1]?.lead ?? 'stock'))
    const byValue = [...springs].sort((a, b) => supplierValue(b) - supplierValue(a))
    expect(supplierValue(byValue[0] ?? springs[0])).toBeGreaterThanOrEqual(supplierValue(byValue[byValue.length - 1] ?? springs[0]))
  })

  it('is findable as a supplier, a vendor, a source, or McMaster', () => {
    for (const query of ['supplier', 'vendor', 'source', 'buy', 'mcmaster']) {
      expect(searchBench(query).some((hit) => hit.id === 'page-suppliers'), query).toBe(true)
    }
  })
})
