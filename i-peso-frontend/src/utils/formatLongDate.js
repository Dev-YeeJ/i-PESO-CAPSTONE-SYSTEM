const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/**
 * A calendar date written formally: "November 3, 2026". Reads only the date part
 * (YYYY-MM-DD) so a midnight-UTC timestamp never slides into another day; text that
 * isn't a date is returned as is, and empty stays empty.
 */
export function formatLongDate(value) {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value))
  if (!match) return String(value)
  const [, year, month, day] = match
  const monthName = MONTHS[Number(month) - 1]
  return monthName ? `${monthName} ${Number(day)}, ${year}` : String(value)
}
