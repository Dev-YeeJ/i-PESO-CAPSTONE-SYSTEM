/**
 * Reads CSV text into rows of cells (RFC 4180): quoted fields may hold commas, line
 * breaks and doubled quotes. A leading byte-order mark and a trailing newline are ignored.
 */
export function parseCsv(text) {
  const source = String(text ?? '').replace(/^\uFEFF/, '')
  const rows = []
  let row = []
  let cell = ''
  let quoted = false

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') { cell += '"'; index += 1 }
      else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(cell); cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1
      row.push(cell); rows.push(row); row = []; cell = ''
    } else {
      cell += char
    }
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows
}
