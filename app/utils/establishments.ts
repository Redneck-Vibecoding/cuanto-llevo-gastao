import type { ExpenseRecord } from '~/stores/expenses'
import { stripAccents } from '~/utils/ocr'

export const COMMON_SUPERMARKETS = [
  'Mercadona',
  'Carrefour',
  'Lidl',
  'Dia',
  'Alcampo',
  'Consum',
  'Charter',
  'Eroski',
  'Aldi',
  'Ahorramas',
  'Farmacia'
] as const

export interface EstablishmentSuggestion {
  name: string
  source: 'common' | 'history'
  count: number
}

export function normalizeEstablishmentKey(name: string): string {
  return stripAccents(name.toLowerCase()).replace(/\s+/g, ' ').trim()
}

/**
 * Builds a deduplicated list of establishment suggestions combining the
 * built-in common supermarkets with every establishment recorded at least once
 * in past expenses.
 */
export function buildEstablishmentSuggestions(
  expenses: ReadonlyArray<Pick<ExpenseRecord, 'description'> & { timestamp?: string }>,
  commonEstablishments: readonly string[] = COMMON_SUPERMARKETS
): EstablishmentSuggestion[] {
  const byKey = new Map<string, EstablishmentSuggestion>()

  for (const name of commonEstablishments) {
    const trimmed = name.trim()
    const key = normalizeEstablishmentKey(trimmed)
    if (!key || byKey.has(key)) continue
    byKey.set(key, {
      name: trimmed,
      source: 'common',
      count: 0
    })
  }

  // Sort oldest -> newest when timestamps are present so the most recent
  // user spelling is retained for custom establishments.
  const orderedExpenses = [...expenses].sort((a, b) => {
    const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0
    const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0
    return (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0)
  })

  for (const expense of orderedExpenses) {
    const trimmed = expense.description?.trim().replace(/\s+/g, ' ') || ''
    const key = normalizeEstablishmentKey(trimmed)
    if (!key) continue

    const existing = byKey.get(key)
    if (existing) {
      existing.count += 1
      if (existing.source === 'history') {
        existing.name = trimmed
      }
    } else {
      byKey.set(key, {
        name: trimmed,
        source: 'history',
        count: 1
      })
    }
  }

  return Array.from(byKey.values())
}

/**
 * Filters and ranks establishment suggestions matching the typed query
 * (case- and accent-insensitive). Prefix matches are ranked first, followed by
 * substring matches, then usage count and common establishments.
 */
export function filterEstablishmentSuggestions(
  query: string,
  suggestions: readonly EstablishmentSuggestion[],
  limit = 8
): EstablishmentSuggestion[] {
  const normalizedQuery = normalizeEstablishmentKey(query)
  if (!normalizedQuery) return []

  const matches = suggestions
    .map(suggestion => {
      const normalizedName = normalizeEstablishmentKey(suggestion.name)
      const index = normalizedName.indexOf(normalizedQuery)
      return { suggestion, index }
    })
    .filter(entry => entry.index !== -1)

  matches.sort((a, b) => {
    const aPrefix = a.index === 0 ? 0 : 1
    const bPrefix = b.index === 0 ? 0 : 1
    if (aPrefix !== bPrefix) return aPrefix - bPrefix

    if (b.suggestion.count !== a.suggestion.count) {
      return b.suggestion.count - a.suggestion.count
    }

    if (a.suggestion.source !== b.suggestion.source) {
      return a.suggestion.source === 'common' ? -1 : 1
    }

    return a.suggestion.name.localeCompare(b.suggestion.name, 'es', { sensitivity: 'base' })
  })

  return matches.slice(0, limit).map(entry => entry.suggestion)
}
