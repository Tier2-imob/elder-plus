/**
 * Repeating tasks. A repeating task is created as one ordinary task per day it falls on (each with its
 * own done/postponed state), all sharing a `seriesId`. This module works out which days those are.
 * Pure (no imports), unit-tested in tests/unit/recurrence.test.mjs.
 */

/** Days of the week counted from Monday: 0 = Monday … 6 = Sunday (the same order as the routine's week). */
export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type Recurrence =
  | { freq: 'none' }
  | { freq: 'daily'; weeks: number }
  | { freq: 'weekly'; weeks: number }
  | { freq: 'days'; days: WeekdayIndex[]; weeks: number }

/** How long a series runs, in weeks, as the form offers it. */
export const REPEAT_WEEKS = [2, 4, 8, 12]

/** A series never creates more tasks than this (12 weeks of daily tasks is 84). */
export const MAX_OCCURRENCES = 120

export const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const WEEKDAY_LONG = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

const pad = (n: number) => String(n).padStart(2, '0')
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dateOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** 0 = Monday … 6 = Sunday. */
const weekdayOf = (d: Date) => ((d.getDay() + 6) % 7) as WeekdayIndex

/** The weekday (0 = Monday) of a "YYYY-MM-DD" day key. */
export function weekdayIndexOf(dayKey: string): WeekdayIndex {
  return weekdayOf(dateOf(dayKey))
}

/**
 * The day keys of the series, in order. The series runs for `weeks` weeks from `startKey` (inclusive):
 * - none: just the start day;
 * - daily: every day;
 * - weekly: the start day, then the same weekday each week;
 * - days: every selected weekday (the start day only if it is one of them).
 * Capped at MAX_OCCURRENCES.
 */
export function occurrenceDays(startKey: string, recurrence: Recurrence): string[] {
  if (recurrence.freq === 'none') return [startKey]

  const start = dateOf(startKey)
  const length = recurrence.weeks * 7
  const out: string[] = []

  for (let i = 0; i < length && out.length < MAX_OCCURRENCES; i++) {
    const day = addDays(start, i)
    const hit =
      recurrence.freq === 'daily' ||
      (recurrence.freq === 'weekly' && i % 7 === 0) ||
      (recurrence.freq === 'days' && recurrence.days.includes(weekdayOf(day)))
    if (hit) out.push(keyOf(day))
  }
  return out
}

/** "Todo dia, por 4 semanas" / "Toda quarta, por 8 semanas" / "Seg, Qua e Sex, por 4 semanas". */
export function describeRecurrence(recurrence: Recurrence, startKey?: string): string {
  if (recurrence.freq === 'none') return 'Não repete'
  const span = `por ${recurrence.weeks} semanas`
  if (recurrence.freq === 'daily') return `Todo dia, ${span}`
  if (recurrence.freq === 'weekly') {
    const day = startKey ? WEEKDAY_LONG[weekdayIndexOf(startKey)] : null
    return day ? `Toda ${day}, ${span}` : `Toda semana, ${span}`
  }
  const names = [...recurrence.days].sort().map((d) => WEEKDAY_SHORT[d])
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : (names[0] ?? '')
  return `${list}, ${span}`
}

/** Is the recurrence usable? "days" needs at least one weekday, and weeks must be a positive whole number. */
export function isValidRecurrence(recurrence: Recurrence): boolean {
  if (recurrence.freq === 'none') return true
  if (!Number.isInteger(recurrence.weeks) || recurrence.weeks < 1) return false
  return recurrence.freq !== 'days' || recurrence.days.length > 0
}
