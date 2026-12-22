import { stripMarkdownFormatting } from '@main/utils/searchSnippet'

import type Database from 'better-sqlite3'

const MAX_REGEXP_CACHE_SIZE = 256

export function registerSqliteFunctions(sqlite: Database.Database): void {
  const regexpCache = new Map<string, RegExp>()
  const getCachedRegexp = (pattern: string): RegExp => {
    const cached = regexpCache.get(pattern)
    if (cached) {
      regexpCache.delete(pattern)
      regexpCache.set(pattern, cached)
      return cached
    }
    const compiled = new RegExp(pattern, 'iu')
    if (regexpCache.size >= MAX_REGEXP_CACHE_SIZE) {
      const oldestKey = regexpCache.keys().next().value
      if (oldestKey !== undefined) regexpCache.delete(oldestKey)
    }
    regexpCache.set(pattern, compiled)
    return compiled
  }

  // SQLite's built-in lower() only converts ASCII letters.
  sqlite.function('unicode_lower', { deterministic: true }, (text: string) => text.toLowerCase())
  sqlite.function('search_regexp', { deterministic: true }, (pattern: string, text: string) =>
    Number(getCachedRegexp(pattern).test(stripMarkdownFormatting(text)))
  )
}
