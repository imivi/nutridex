/**
 * Shared date formatting and manipulation utilities without external dependencies.
 */

/**
 * Formats a Date object to 'YYYY-MM-DD' string in local time.
 */
export function formatDate(d: Date = new Date()): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Returns today's date formatted as 'YYYY-MM-DD'.
 */
export function getTodayString(): string {
  return formatDate(new Date())
}

/**
 * Parses a 'YYYY-MM-DD' string into a local Date object.
 */
export function parseDateString(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/**
 * Shifts a 'YYYY-MM-DD' string by a given number of calendar days.
 */
export function shiftDateString(dateStr: string, daysDelta: number): string {
  const d = parseDateString(dateStr)
  d.setDate(d.getDate() + daysDelta)
  return formatDate(d)
}

/**
 * Formats a Date or date string to 'MM/DD' format.
 */
export function formatMonthDay(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${month}/${day}`
}

/**
 * Adds a number of calendar days to a Date or date string, safely handling DST changes.
 */
export function addDays(dateInput: string | Date, daysDelta: number): Date {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : new Date(dateInput.getTime())
  d.setDate(d.getDate() + daysDelta)
  return d
}

/**
 * Formats a 'YYYY-MM-DD' date string into a friendly, readable format (e.g. 'Sun, Oct 25, 2026').
 */
export function formatFriendlyDate(dateStr: string): string {
  const d = parseDateString(dateStr)
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}


