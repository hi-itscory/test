/** Small date helpers. Health data is read in the patient's local calendar. */

export const DAY_MS = 86_400_000

/** Parse FHIR date / dateTime strings. A bare date (YYYY-MM-DD) is local, not UTC. */
export function parseDate(value: string | Date): Date {
  if (value instanceof Date) return value
  const bare = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(value)
  if (bare) return new Date(Number(bare[1]), Number(bare[2] ?? 1) - 1, Number(bare[3] ?? 1))
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? new Date(0) : d
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

export function addMonths(d: Date, n: number): Date {
  const out = new Date(d)
  const day = out.getDate()
  out.setDate(1)
  out.setMonth(out.getMonth() + n)
  const last = new Date(out.getFullYear(), out.getMonth() + 1, 0).getDate()
  out.setDate(Math.min(day, last))
  return out
}

/** Whole calendar days from `a` to `b` (positive when b is later). */
export function daysBetween(a: Date | string, b: Date | string): number {
  const da = startOfDay(parseDate(a)).getTime()
  const db = startOfDay(parseDate(b)).getTime()
  return Math.round((db - da) / DAY_MS)
}

export function ageOn(birthDate: string, now: Date): number {
  const b = parseDate(birthDate)
  let age = now.getFullYear() - b.getFullYear()
  const beforeBirthday =
    now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())
  if (beforeBirthday) age -= 1
  return age
}

type DateStyle = 'short' | 'medium' | 'long' | 'monthYear' | 'month' | 'weekday' | 'time' | 'dayMonth'

const FORMATS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  short: { month: 'short', day: 'numeric' },
  medium: { month: 'short', day: 'numeric', year: 'numeric' },
  long: { weekday: 'long', month: 'long', day: 'numeric' },
  monthYear: { month: 'short', year: 'numeric' },
  month: { month: 'long' },
  weekday: { weekday: 'short' },
  time: { hour: 'numeric', minute: '2-digit' },
  dayMonth: { weekday: 'short', month: 'short', day: 'numeric' },
}

export function fmtDate(value: string | Date, style: DateStyle = 'medium'): string {
  return new Intl.DateTimeFormat('en-US', FORMATS[style]).format(parseDate(value))
}

/** "Nov 18" this year, "Nov 18, 2024" otherwise. */
export function fmtSmartDate(value: string | Date, now: Date): string {
  const d = parseDate(value)
  return fmtDate(d, d.getFullYear() === now.getFullYear() ? 'short' : 'medium')
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`
}

/** Rough human span for a number of days: "5 days", "3 weeks", "4 months", "2 years". */
export function spanOfDays(days: number): string {
  const n = Math.abs(days)
  if (n < 14) return plural(n, 'day')
  if (n < 60) return plural(Math.round(n / 7), 'week')
  if (n < 365 * 1.5) return plural(Math.max(2, Math.round(n / 30.44)), 'month')
  if (n < 365 * 2) return '1½ years'
  return plural(Math.round(n / 365.25), 'year')
}

/** "today", "tomorrow", "in 5 days", "3 weeks ago". */
export function relativeDay(value: string | Date, now: Date): string {
  const days = daysBetween(now, value)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  return days > 0 ? `in ${spanOfDays(days)}` : `${spanOfDays(days)} ago`
}

export function greeting(now: Date): string {
  const h = now.getHours()
  if (h < 5) return 'Good evening'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}
