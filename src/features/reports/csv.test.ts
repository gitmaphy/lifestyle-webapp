import { describe, expect, it } from 'vitest'
import { csvCell, toCsv } from './csv'

describe('csv', () => {
  it('keeps formulas as text (CSV injection)', () => {
    expect(csvCell('=HYPERLINK("http://x","y")')).toBe(`"'=HYPERLINK(""http://x"",""y"")"`)
    expect(csvCell('+1')).toBe("'+1")
    expect(csvCell('-2+3')).toBe("'-2+3")
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(csvCell('\tcmd')).toBe("'\tcmd")
  })
  it('leaves numbers, empty and plain text alone', () => {
    expect(csvCell(-150.5)).toBe('-150.5')
    expect(csvCell(null)).toBe('')
    expect(csvCell('Court 1')).toBe('Court 1')
  })
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('two\nlines')).toBe('"two\nlines"')
  })
  it('builds a file with a header row and CRLF lines', () => {
    const csv = toCsv(
      [
        { header: 'Court', value: (r: { n: string; v: number }) => r.n },
        { header: 'Hours', value: (r) => r.v },
      ],
      [{ n: 'Court 1', v: 2 }],
    )
    expect(csv).toBe('Court,Hours\r\nCourt 1,2\r\n')
  })
})
