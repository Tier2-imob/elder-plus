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

// ─── Conversa (aparência estilo chat) ────────────────────────────────────────

/** "14:05". */
export function clockTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** Os dois momentos caem no mesmo dia (no horário local)? */
export function sameDay(a: Date, b: Date): boolean {
  return startOfDay(a) === startOfDay(b)
}

/** Título da divisória de um dia na conversa: "Hoje", "Ontem" ou "02/12/2026". */
export function dayLabel(date: Date, now: Date): string {
  const daysAgo = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  if (daysAgo === 0) return 'Hoje'
  if (daysAgo === 1) return 'Ontem'
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** O horário curto de uma linha da lista de conversas: "14:05", "Ontem" ou "02/12/2026". */
export function listTime(date: Date, now: Date): string {
  return sameDay(date, now) ? clockTime(date) : dayLabel(date, now)
}

/** O recado mais recente entre várias listas (um recado ainda sem hora do servidor conta como o mais novo). */
export function latestOf<T extends { createdAt: Date | null }>(...lists: T[][]): T | null {
  let best: T | null = null
  const time = (n: T) => n.createdAt?.getTime() ?? Infinity
  for (const list of lists) for (const note of list) if (!best || time(note) > time(best)) best = note
  return best
}

type Row<T> = { kind: 'note'; note: T } | { kind: 'day'; label: string; key: string } | { kind: 'new'; key: string }

/**
 * As linhas de uma conversa a partir dos recados do MAIS NOVO para o mais antigo (a lista é desenhada
 * invertida: a primeira linha fica embaixo). Depois do recado mais antigo de cada dia vem a divisória do
 * dia (que, invertida, aparece acima dele), e depois do mais antigo dos recados novos vem "Novos recados".
 */
export function chatRows<T extends { id: string; createdAt: Date | null }>(
  newestFirst: T[],
  freshIds: ReadonlySet<string>,
  now: Date
): Row<T>[] {
  const rows: Row<T>[] = []
  newestFirst.forEach((note, i) => {
    rows.push({ kind: 'note', note })
    const older = newestFirst[i + 1]
    if (freshIds.has(note.id) && !(older && freshIds.has(older.id))) rows.push({ kind: 'new', key: `new-${note.id}` })
    const when = note.createdAt ?? now
    const olderWhen = older ? (older.createdAt ?? now) : null
    if (!olderWhen || !sameDay(when, olderWhen)) {
      rows.push({ kind: 'day', label: dayLabel(when, now), key: `day-${note.id}` })
    }
  })
  return rows
}
