import { describe, expect, it } from 'vitest'
import { parseCsv } from '../parseCsv'

describe('parseCsv', () => {
  it('keeps quoted commas, escaped quotes and line breaks inside their cells', () => {
    expect(parseCsv('a,"b, c","say ""hi"""\r\n1,"line\nbreak",3')).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['1', 'line\nbreak', '3'],
    ])
  })

  it('drops the byte-order mark Excel-friendly exports start with', () => {
    expect(parseCsv('\uFEFFName,Age\nAna,30')[0][0]).toBe('Name')
  })

  it('ignores a trailing newline and keeps empty cells', () => {
    expect(parseCsv('a,,c\n')).toEqual([['a', '', 'c']])
  })
})
