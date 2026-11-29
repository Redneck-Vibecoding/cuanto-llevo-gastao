import { describe, expect, it } from 'vitest'
import {
  COMMON_SUPERMARKETS,
  buildEstablishmentSuggestions,
  filterEstablishmentSuggestions,
  normalizeEstablishmentKey
} from '../../app/utils/establishments'

describe('establishments autocomplete helpers', () => {
  it('normalizes establishment keys case- and accent-insensitively', () => {
    expect(normalizeEstablishmentKey('  Panadería   El Horno  ')).toBe('panaderia el horno')
    expect(normalizeEstablishmentKey('DÍA')).toBe('dia')
  })

  it('combines common supermarkets and manually registered establishments without duplicates', () => {
    const suggestions = buildEstablishmentSuggestions([
      { description: 'mercadona', timestamp: '2026-10-01T10:00:00Z' },
      { description: 'Panadería El Horno', timestamp: '2026-10-02T10:00:00Z' },
      { description: 'Frutería Pepita', timestamp: '2026-10-03T10:00:00Z' },
      { description: 'Panaderia El Horno', timestamp: '2026-10-04T10:00:00Z' },
      { description: '   ', timestamp: '2026-10-05T10:00:00Z' }
    ])

    const names = suggestions.map(s => s.name)
    // All common supermarkets are present
    for (const market of COMMON_SUPERMARKETS) {
      expect(names).toContain(market)
    }
    // Custom establishments registered at least once are included
    expect(names).toContain('Frutería Pepita')
    // Deduplicated case/accent-insensitively with count tracked
    const mercadona = suggestions.find(s => s.name === 'Mercadona')
    expect(mercadona).toEqual({ name: 'Mercadona', source: 'common', count: 1 })
    const panaderia = suggestions.filter(s => normalizeEstablishmentKey(s.name) === 'panaderia el horno')
    expect(panaderia).toHaveLength(1)
    expect(panaderia[0]?.count).toBe(2)
    expect(panaderia[0]?.source).toBe('history')
  })

  it('filters suggestions matching typed query accent-insensitively and ranks prefix matches first', () => {
    const suggestions = buildEstablishmentSuggestions([
      { description: 'Panadería El Horno', timestamp: '2026-10-01T10:00:00Z' },
      { description: 'Hipermercado El Paso', timestamp: '2026-10-02T10:00:00Z' },
      { description: 'Mercadona', timestamp: '2026-10-03T10:00:00Z' },
      { description: 'Mercadona', timestamp: '2026-10-04T10:00:00Z' }
    ])

    expect(filterEstablishmentSuggestions('', suggestions)).toEqual([])

    const panMatches = filterEstablishmentSuggestions('pan', suggestions)
    expect(panMatches.map(m => m.name)).toEqual(['Panadería El Horno'])

    const merMatches = filterEstablishmentSuggestions('mer', suggestions)
    // 'Mercadona' starts with 'mer' (prefix match), 'Hipermercado El Paso' contains 'mer'
    expect(merMatches.map(m => m.name)).toEqual(['Mercadona', 'Hipermercado El Paso'])
  })

  it('ranks more frequently used establishments higher within the same match tier', () => {
    const suggestions = buildEstablishmentSuggestions([
      { description: 'Bazar Central', timestamp: '2026-10-01T10:00:00Z' },
      { description: 'Bazar Oriental', timestamp: '2026-10-02T10:00:00Z' },
      { description: 'Bazar Oriental', timestamp: '2026-10-03T10:00:00Z' }
    ])

    const matches = filterEstablishmentSuggestions('baz', suggestions)
    expect(matches.map(m => m.name)).toEqual(['Bazar Oriental', 'Bazar Central'])
  })
})
