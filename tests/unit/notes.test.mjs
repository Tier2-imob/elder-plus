import assert from 'node:assert/strict'
import { test } from 'node:test'

import { NOTE_MAX, cleanNote, formatNoteDate } from '../../src/services/notes.ts'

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
