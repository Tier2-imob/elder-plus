/**
 * Posology: when a medication is taken and how much. A medication has a few times of the day, an amount
 * for each, and a schedule that says on which days those times apply (every day, some weekdays, or every
 * N days), optionally ending on a date. Pure (no imports), unit-tested in tests/unit/posology.test.mjs.
 *
 * A medication saved before this existed has no schedule: it is "todo dia", with one unit per time.
 */

/** Days of the week counted from Monday: 0 = Monday … 6 = Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type Schedule = {
  freq: 'daily' | 'days' | 'interval'
  /** For `days`: the weekdays it is taken on. */
  days?: Weekday[]
  /** For `interval`: every N days, counting from `startDate`. */
  everyDays?: number
  /** First day of the treatment, "YYYY-MM-DD". */
  startDate: string
  /** Last day, when the treatment has an end. */
  endDate?: string | null
}

export type Slot = { time: string; amount: number }

/** What the posology needs from a medication. */
export type PosologyMed = {
  /** Times of the day, "HH:MM". */
  times: string[]
  /** Amount taken at each time (default 1). */
  amounts?: Record<string, number>
  schedule?: Schedule | null
  /** The day it was registered, "YYYY-MM-DD": nothing is expected before it. */
  createdDay?: string
}

export type DoseState = 'tomou' | 'nao-tomou' | 'atrasou'

export type DoseRecord = {
  date: string
  time: string
  state: DoseState
  /** When the dose was registered. */
  recordedAt: Date | null
}

export type DoseRow = {
  dayKey: string
  time: string
  amount: number
  /** `sem-registro`: the time passed and nobody registered the dose. */
  status: DoseState | 'sem-registro'
  /** "HH:MM" it was registered at (the moment someone tapped "Tomei"), when registered. */
  tookAt: string | null
}

export const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

/** Longest look back when working out the doses that were expected (keeps the work small). */
export const LOOKBACK_DAYS = 60

const pad = (n: number) => String(n).padStart(2, '0')
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dateOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const weekdayOf = (d: Date) => ((d.getDay() + 6) % 7) as Weekday
const daysBetween = (a: string, b: string) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / 86_400_000)
const minutesOf = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** The medication's schedule, or "todo dia" from the day it was registered when it has none. */
export function scheduleOf(med: PosologyMed): Schedule {
  return med.schedule ?? { freq: 'daily', startDate: med.createdDay ?? '0000-01-01', endDate: null }
}

/** Is the medication taken on this day? */
export function isDueOn(schedule: Schedule, dayKey: string): boolean {
  if (dayKey < schedule.startDate) return false
  if (schedule.endDate && dayKey > schedule.endDate) return false
  if (schedule.freq === 'daily') return true
  if (schedule.freq === 'days') return (schedule.days ?? []).includes(weekdayOf(dateOf(dayKey)))
  const every = Math.max(1, schedule.everyDays ?? 1)
  return daysBetween(schedule.startDate, dayKey) % every === 0
}

/** The doses of a day, in time order: nothing on a day the medication is not taken. */
export function slotsOn(med: PosologyMed, dayKey: string): Slot[] {
  if (!isDueOn(scheduleOf(med), dayKey)) return []
  return [...med.times].sort().map((time) => ({ time, amount: med.amounts?.[time] ?? 1 }))
}

/** The next day (today included) the medication is taken, or null when the treatment is over. */
export function nextDueDay(med: PosologyMed, fromKey: string, searchDays = 400): string | null {
  const schedule = scheduleOf(med)
  for (let i = 0; i < searchDays; i++) {
    const key = keyOf(addDays(dateOf(fromKey), i))
    if (schedule.endDate && key > schedule.endDate) return null
    if (isDueOn(schedule, key)) return key
  }
  return null
}

/** The share of days the medication is taken on: 1 every day, 3/7 on three weekdays, 1/N every N days. */
function dueFraction(schedule: Schedule): number {
  if (schedule.freq === 'daily') return 1
  if (schedule.freq === 'days') return (schedule.days ?? []).length / 7
  return 1 / Math.max(1, schedule.everyDays ?? 1)
}

/** Units taken in a day it is taken on (the sum of the amounts of its times). */
export function unitsPerDueDay(med: PosologyMed): number {
  return med.times.reduce((sum, t) => sum + (med.amounts?.[t] ?? 1), 0)
}

/** Average units per day over the schedule, for estimating how many days the stock lasts. */
export function unitsPerDay(med: PosologyMed): number {
  return unitsPerDueDay(med) * dueFraction(scheduleOf(med))
}

/** How many doses a week, on average. */
export function dosesPerWeek(med: PosologyMed): number {
  return Math.round(med.times.length * 7 * dueFraction(scheduleOf(med)) * 10) / 10
}

/** "Todo dia", "Seg, Qua e Sex" or "A cada 3 dias", with "· até 20/12" when it ends. */
export function describeSchedule(schedule: Schedule): string {
  let base = 'Todo dia'
  if (schedule.freq === 'days') {
    const names = [...(schedule.days ?? [])].sort().map((d) => WEEKDAY_SHORT[d])
    base = names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : (names[0] ?? 'Nenhum dia')
  } else if (schedule.freq === 'interval') {
    const n = Math.max(1, schedule.everyDays ?? 1)
    base = n === 1 ? 'Todo dia' : `A cada ${n} dias`
  }
  if (schedule.endDate) base += ` · até ${schedule.endDate.slice(8)}/${schedule.endDate.slice(5, 7)}`
  return base
}

/** An amount for people: 1 → "1", 0.5 → "0,5", 2.5 → "2,5". */
export function formatAmount(amount: number): string {
  return String(Math.round(amount * 100) / 100).replace('.', ',')
}

/**
 * Every dose that was due from the medication's first day up to `now` (doses whose time has not come
 * yet are left out), looking back at most LOOKBACK_DAYS.
 */
export function expectedDoses(med: PosologyMed, now: Date): { dayKey: string; time: string; amount: number }[] {
  const today = keyOf(now)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const earliest = keyOf(addDays(dateOf(today), -LOOKBACK_DAYS))
  const from = med.createdDay && med.createdDay > earliest ? med.createdDay : earliest
  const out: { dayKey: string; time: string; amount: number }[] = []
  for (let i = 0; i <= daysBetween(from, today); i++) {
    const dayKey = keyOf(addDays(dateOf(from), i))
    for (const slot of slotsOn(med, dayKey)) {
      if (dayKey === today && minutesOf(slot.time) > nowMinutes) continue
      out.push({ dayKey, ...slot })
    }
  }
  return out
}

/**
 * The most recent `limit` doses, newest first, as the history table shows them: each due dose with
 * what became of it (taken, taken late, skipped, or "sem registro" when nobody registered it), plus any
 * registered dose that no longer matches the schedule.
 */
export function lastDoses(med: PosologyMed, records: DoseRecord[], now: Date, limit = 10): DoseRow[] {
  const byKey = new Map(records.map((r) => [`${r.date}_${r.time}`, r]))
  const rows = new Map<string, DoseRow>()
  const clock = (d: Date | null) => (d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : null)

  for (const dose of expectedDoses(med, now)) {
    const key = `${dose.dayKey}_${dose.time}`
    const record = byKey.get(key)
    rows.set(key, {
      dayKey: dose.dayKey,
      time: dose.time,
      amount: dose.amount,
      status: record ? record.state : 'sem-registro',
      tookAt: record && record.state !== 'nao-tomou' ? clock(record.recordedAt) : null,
    })
  }
  // A registered dose the current schedule no longer expects (the posology was changed since).
  for (const record of records) {
    const key = `${record.date}_${record.time}`
    if (rows.has(key)) continue
    rows.set(key, {
      dayKey: record.date,
      time: record.time,
      amount: med.amounts?.[record.time] ?? 1,
      status: record.state,
      tookAt: record.state !== 'nao-tomou' ? clock(record.recordedAt) : null,
    })
  }

  return [...rows.values()]
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey) || b.time.localeCompare(a.time))
    .slice(0, limit)
}
