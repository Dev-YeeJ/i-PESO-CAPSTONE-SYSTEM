/**
 * Splits a label into lines of about `maxChars`, breaking only between words, so a
 * long category name stays complete instead of being cut short with "…". A single
 * word longer than the limit keeps a line of its own.
 */
export function wrapLabel(value, maxChars = 18) {
  const text = String(value ?? '').trim() || 'Not specified'
  const lines = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && next.length > maxChars) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}
