/**
 * The "Resumo da semana" numbers for the routine. Pure (no React or Firebase), unit-tested in
 * tests/unit/week-summary.test.mjs. It has no imports on purpose, so node can run its tests as they are.
 */

type TaskLike = { id: string; dayKey: string; time: string }

export type WeekTaskSummary = {
  /** Tasks whose day falls in the week. */
  scheduled: number
  /** Concluded by whoever may conclude. */
  done: number
  /** Reported as done by the person in charge, waiting for a manager to confirm. Not "perdida". */
  awaiting: number
  /** Not concluded and still ahead in time. */
  remaining: number
  /** Not concluded and their time has already passed (forgotten, or simply not marked). */
  missed: number
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Minutes of the day of "HH:MM" or "<n>h"; the end of the day when it can't be read. */
function minutesOf(time: string): number {
  const hhmm = /^(\d{1,2}):(\d{2})$/.exec(time.trim())
  if (hhmm && Number(hhmm[1]) <= 23 && Number(hhmm[2]) <= 59) return Number(hhmm[1]) * 60 + Number(hhmm[2])
  const hour = /^(\d{1,2})\s*[hH]?$/.exec(time.trim())
  if (hour && Number(hour[1]) <= 23) return Number(hour[1]) * 60
  return 23 * 60 + 59
}

/**
 * Counts the week's tasks. `weekKeys` are the 7 day keys ("YYYY-MM-DD") of the week. A task is
 * "perdida" when its day is before today, or it is today and its time is already behind `now`.
 */
export function weekTaskSummary(
  tasks: TaskLike[],
  doneIds: Set<string>,
  awaitingIds: Set<string>,
  weekKeys: string[],
  now: Date
): WeekTaskSummary {
  const week = new Set(weekKeys)
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const summary: WeekTaskSummary = { scheduled: 0, done: 0, awaiting: 0, remaining: 0, missed: 0 }

  for (const task of tasks) {
    if (!week.has(task.dayKey)) continue
    summary.scheduled++
    if (doneIds.has(task.id)) summary.done++
    else if (awaitingIds.has(task.id)) summary.awaiting++
    else if (task.dayKey < today || (task.dayKey === today && minutesOf(task.time) < nowMinutes)) summary.missed++
    else summary.remaining++
  }
  return summary
}
