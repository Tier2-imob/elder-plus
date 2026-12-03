/**
 * The circle's "mural de recados": short messages members leave for each other. Pure (no imports),
 * unit-tested in tests/unit/notes.test.mjs.
 */

export const NOTE_MAX = 500

/** The note as it will be saved (trimmed), or null when it is empty or too long. */
export function cleanNote(text: string): string | null {
  const clean = text.trim()
  return clean.length >= 1 && clean.length <= NOTE_MAX ? clean : null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** "Hoje, 14:05", "Ontem, 09:10" or "02/12, 09:10": when a note was left, in the viewer's local time. */
export function formatNoteDate(date: Date, now: Date): string {
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const daysAgo = Math.round((dayStart(now) - dayStart(date)) / 86_400_000)
  if (daysAgo === 0) return `Hoje, ${time}`
  if (daysAgo === 1) return `Ontem, ${time}`
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
  return date.getFullYear() === now.getFullYear() ? `${day}, ${time}` : `${day}/${date.getFullYear()}, ${time}`
}
