/** iOS-friendly draft helpers: keep the raw string while typing. */

export function isNumericDraft(value: string, allowDecimal = true): boolean {
  if (value === '') return true
  if (allowDecimal) return /^\d*\.?\d*$/.test(value)
  return /^\d*$/.test(value)
}

export function parseDraftNumber(value: string): number | null {
  const trimmed = value.trim().replace(',', '.')
  if (!trimmed || trimmed === '.' || trimmed === '-' || trimmed === '-.') return null
  if (!/^-?\d*\.?\d+$/.test(trimmed) && !/^-?\d+\.$/.test(trimmed) && !/^-?\d+$/.test(trimmed)) {
    const n = Number(trimmed)
    return Number.isFinite(n) ? n : null
  }
  if (trimmed.endsWith('.')) {
    const n = Number(trimmed.slice(0, -1))
    return Number.isFinite(n) ? n : null
  }
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

export function parsePositiveDraft(value: string): number | null {
  const n = parseDraftNumber(value)
  return n !== null && n > 0 ? n : null
}

export function parseNonNegativeDraft(value: string): number | null {
  const n = parseDraftNumber(value)
  return n !== null && n >= 0 ? n : null
}

export function draftFromNumber(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '' : String(value)
}
