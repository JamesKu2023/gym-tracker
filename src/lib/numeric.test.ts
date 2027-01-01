import { describe, expect, it } from 'vitest'
import {
  draftFromNumber,
  isNumericDraft,
  parseDraftNumber,
  parseNonNegativeDraft,
  parsePositiveDraft,
} from './numeric'

describe('numeric draft parsing', () => {
  it('allows empty and partial decimal drafts while typing', () => {
    expect(isNumericDraft('')).toBe(true)
    expect(isNumericDraft('.')).toBe(true)
    expect(isNumericDraft('81.')).toBe(true)
    expect(isNumericDraft('81.4')).toBe(true)
    expect(isNumericDraft('81.4.2')).toBe(false)
    expect(isNumericDraft('12a')).toBe(false)
    expect(isNumericDraft('3000', false)).toBe(true)
    expect(isNumericDraft('30.5', false)).toBe(false)
  })

  it('parses cleared, integer, and decimal values without treating empty as 0', () => {
    expect(parseDraftNumber('')).toBeNull()
    expect(parseDraftNumber('.')).toBeNull()
    expect(parseDraftNumber('81.')).toBe(81)
    expect(parseDraftNumber('81.4')).toBe(81.4)
    expect(parseDraftNumber('3000')).toBe(3000)
    expect(parsePositiveDraft('0')).toBeNull()
    expect(parsePositiveDraft('')).toBeNull()
    expect(parseNonNegativeDraft('0')).toBe(0)
    expect(parseNonNegativeDraft('')).toBeNull()
  })

  it('round-trips saved numbers back into draft strings', () => {
    expect(draftFromNumber(null)).toBe('')
    expect(draftFromNumber(81.4)).toBe('81.4')
  })
})
