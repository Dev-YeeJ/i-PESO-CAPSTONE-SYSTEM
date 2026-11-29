import { describe, expect, it } from 'vitest'
import { formatLongDate } from '../formatLongDate'

describe('formatLongDate', () => {
  it('writes a date as "November 3, 2026"', () => {
    expect(formatLongDate('2026-11-03')).toBe('November 3, 2026')
  })

  it('keeps the calendar day of a UTC timestamp (no shift into the next day)', () => {
    expect(formatLongDate('2026-11-03T00:00:00.000000Z')).toBe('November 3, 2026')
    expect(formatLongDate('2026-12-31T23:00:00Z')).toBe('December 31, 2026')
  })

  it('leaves empty values empty', () => {
    expect(formatLongDate(null)).toBe('')
    expect(formatLongDate('')).toBe('')
  })

  it('returns text it cannot read as a date unchanged', () => {
    expect(formatLongDate('not a date')).toBe('not a date')
  })
})
