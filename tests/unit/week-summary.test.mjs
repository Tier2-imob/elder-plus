import assert from 'node:assert/strict'
import { test } from 'node:test'

import { weekTaskSummary } from '../../src/services/week-summary.ts'

// Thursday 12/11/2026, 15:00. The week is Mon 09/11 to Sun 15/11.
const NOW = new Date(2026, 10, 12, 15, 0)
const WEEK = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']
const t = (id, dayKey, time = '09:00') => ({ id, dayKey, time })
const none = new Set()

test('only the tasks of the week are counted', () => {
  const tasks = [t('a', '2026-11-10'), t('b', '2026-11-16'), t('c', '2026-11-08')]
  assert.equal(weekTaskSummary(tasks, none, none, WEEK, NOW).scheduled, 1)
})

test('concluded tasks count as done, whatever their time', () => {
  const tasks = [t('a', '2026-11-10'), t('b', '2026-11-13')]
  const s = weekTaskSummary(tasks, new Set(['a', 'b']), none, WEEK, NOW)
  assert.deepEqual(s, { scheduled: 2, done: 2, awaiting: 0, remaining: 0, missed: 0 })
})

test('a task on a past day, or earlier today, that is not concluded is missed', () => {
  const tasks = [t('past', '2026-11-10'), t('earlier-today', '2026-11-12', '14:59')]
  assert.equal(weekTaskSummary(tasks, none, none, WEEK, NOW).missed, 2)
})

test('a task later today or on a coming day is still remaining', () => {
  const tasks = [t('later-today', '2026-11-12', '15:00'), t('tomorrow', '2026-11-13', '07:00'), t('sun', '2026-11-15')]
  const s = weekTaskSummary(tasks, none, none, WEEK, NOW)
  assert.equal(s.remaining, 3)
  assert.equal(s.missed, 0)
})

test('a task waiting for confirmation is neither missed nor remaining', () => {
  const tasks = [t('a', '2026-11-10')]
  const s = weekTaskSummary(tasks, none, new Set(['a']), WEEK, NOW)
  assert.deepEqual(s, { scheduled: 1, done: 0, awaiting: 1, remaining: 0, missed: 0 })
})

test('the four groups always add up to the scheduled tasks', () => {
  const tasks = [t('1', '2026-11-09'), t('2', '2026-11-11'), t('3', '2026-11-12', '20:00'), t('4', '2026-11-14'), t('5', '2026-11-12', '10:00')]
  const s = weekTaskSummary(tasks, new Set(['1']), new Set(['2']), WEEK, NOW)
  assert.equal(s.done + s.awaiting + s.remaining + s.missed, s.scheduled)
  assert.deepEqual(s, { scheduled: 5, done: 1, awaiting: 1, remaining: 2, missed: 1 })
})

test('an unreadable time counts as the end of the day', () => {
  const tasks = [t('x', '2026-11-12', 'cedo')]
  assert.equal(weekTaskSummary(tasks, none, none, WEEK, NOW).remaining, 1)
})

test('"8h" style times are read', () => {
  const tasks = [t('x', '2026-11-12', '8h')]
  assert.equal(weekTaskSummary(tasks, none, none, WEEK, NOW).missed, 1)
})
