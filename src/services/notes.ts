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

/** The two kinds of note: for the whole circle, or sent to a single member. */
export type NoteKind = 'circle' | 'direct'

type NoteLike = { id: string; authorUid: string; createdAt: Date | null }

/**
 * Is the note new for `meUid`? A note is new when somebody else wrote it after the last time the viewer
 * looked at that kind of note (`seenAt`, null = never looked). A note still waiting for its server time
 * (`createdAt` null) was just written on this device, so it is the viewer's own and never new.
 */
export function isUnread(note: NoteLike, meUid: string, seenAt: Date | null): boolean {
  if (note.authorUid === meUid || !note.createdAt) return false
  return seenAt === null || note.createdAt.getTime() > seenAt.getTime()
}

export function unreadNotes<T extends NoteLike>(notes: T[], meUid: string, seenAt: Date | null): T[] {
  return notes.filter((n) => isUnread(n, meUid, seenAt))
}

/**
 * The moment to store as "seen": now, but never before the newest note on the list, so a device clock a
 * little behind the server cannot leave a note it just showed counted as new.
 */
export function seenMoment(notes: { createdAt: Date | null }[], now: Date): Date {
  const newest = notes.reduce((max, n) => (n.createdAt && n.createdAt.getTime() > max ? n.createdAt.getTime() : max), 0)
  return new Date(Math.max(now.getTime(), newest))
}
