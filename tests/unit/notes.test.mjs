import assert from 'node:assert/strict'
import { test } from 'node:test'

import { NOTE_MAX, cleanNote, formatNoteDate, isUnread, seenMoment, unreadNotes } from '../../src/services/notes.ts'

test('cleanNote trims, and refuses empty or too long notes', () => {
  assert.equal(cleanNote('  Oi, tudo bem?  '), 'Oi, tudo bem?')
  assert.equal(cleanNote('   '), null)
  assert.equal(cleanNote(''), null)
  assert.equal(cleanNote('a'.repeat(NOTE_MAX)), 'a'.repeat(NOTE_MAX))
  assert.equal(cleanNote('a'.repeat(NOTE_MAX + 1)), null)
})

const NOW = new Date(2026, 11, 2, 15, 30) // 02/12/2026 15:30

test('a note from today says "Hoje"', () => {
  assert.equal(formatNoteDate(new Date(2026, 11, 2, 9, 5), NOW), 'Hoje, 09:05')
})

test('a note from yesterday says "Ontem", also across midnight', () => {
  assert.equal(formatNoteDate(new Date(2026, 11, 1, 23, 59), NOW), 'Ontem, 23:59')
  assert.equal(formatNoteDate(new Date(2026, 11, 1, 0, 1), new Date(2026, 11, 2, 0, 5)), 'Ontem, 00:01')
})

test('an older note shows the date, with the year only when it is another year', () => {
  assert.equal(formatNoteDate(new Date(2026, 10, 20, 8, 0), NOW), '20/11, 08:00')
  assert.equal(formatNoteDate(new Date(2025, 11, 31, 18, 45), NOW), '31/12/2025, 18:45')
})

const note = (id, authorUid, createdAt) => ({ id, authorUid, createdAt })

test('a note from somebody else is new until the viewer looked after it was written', () => {
  const n = note('1', 'bia', new Date(2026, 11, 2, 10, 0))
  assert.equal(isUnread(n, 'ana', null), true) // never looked
  assert.equal(isUnread(n, 'ana', new Date(2026, 11, 2, 9, 0)), true)
  assert.equal(isUnread(n, 'ana', new Date(2026, 11, 2, 10, 0)), false) // looked at that very moment
  assert.equal(isUnread(n, 'ana', new Date(2026, 11, 2, 11, 0)), false)
})

test('the viewer\'s own notes, and notes still waiting for the server time, are never new', () => {
  assert.equal(isUnread(note('1', 'ana', new Date(2026, 11, 2)), 'ana', null), false)
  assert.equal(isUnread(note('2', 'bia', null), 'ana', null), false)
})

test('unreadNotes keeps just the new ones', () => {
  const list = [
    note('old', 'bia', new Date(2026, 11, 1)),
    note('new1', 'bia', new Date(2026, 11, 3)),
    note('mine', 'ana', new Date(2026, 11, 3)),
    note('new2', 'cho', new Date(2026, 11, 4)),
  ]
  assert.deepEqual(unreadNotes(list, 'ana', new Date(2026, 11, 2)).map((n) => n.id), ['new1', 'new2'])
})

test('seenMoment is now, or the newest note when the device clock is behind', () => {
  const now = new Date(2026, 11, 2, 10, 0)
  assert.equal(seenMoment([note('a', 'bia', new Date(2026, 11, 2, 9, 0))], now).getTime(), now.getTime())
  const ahead = new Date(2026, 11, 2, 10, 5)
  assert.equal(seenMoment([note('a', 'bia', ahead)], now).getTime(), ahead.getTime())
  assert.equal(seenMoment([], now).getTime(), now.getTime())
})
