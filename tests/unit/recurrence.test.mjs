import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  MAX_OCCURRENCES,
  describeRecurrence,
  isValidRecurrence,
  occurrenceDays,
  weekdayIndexOf,
} from '../../src/services/recurrence.ts'

// 02/12/2026 is a Wednesday.
const START = '2026-12-02'

test('weekdayIndexOf counts from Monday', () => {
  assert.equal(weekdayIndexOf('2026-11-30'), 0) // Monday
  assert.equal(weekdayIndexOf(START), 2) // Wednesday
  assert.equal(weekdayIndexOf('2026-12-06'), 6) // Sunday
})

test('no repetition is just the day', () => {
  assert.deepEqual(occurrenceDays(START, { freq: 'none' }), [START])
})

test('daily runs for the chosen weeks, start day included', () => {
  const days = occurrenceDays(START, { freq: 'daily', weeks: 2 })
  assert.equal(days.length, 14)
  assert.equal(days[0], '2026-12-02')
  assert.equal(days[13], '2026-12-15')
})

test('weekly repeats on the same weekday, one per week', () => {
  assert.deepEqual(occurrenceDays(START, { freq: 'weekly', weeks: 4 }), [
    '2026-12-02', '2026-12-09', '2026-12-16', '2026-12-23',
  ])
})

test('specific days: only the selected weekdays, from the start day on', () => {
  // Monday (0), Wednesday (2) and Friday (4), for 2 weeks starting on a Wednesday.
  assert.deepEqual(occurrenceDays(START, { freq: 'days', days: [0, 2, 4], weeks: 2 }), [
    '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14',
  ])
})

test('specific days: the start day is left out when it is not selected', () => {
  const days = occurrenceDays(START, { freq: 'days', days: [0], weeks: 2 }) // Mondays only
  assert.deepEqual(days, ['2026-12-07', '2026-12-14'])
})

test('a series crosses months and years', () => {
  const days = occurrenceDays('2026-12-28', { freq: 'weekly', weeks: 3 })
  assert.deepEqual(days, ['2026-12-28', '2027-01-04', '2027-01-11'])
})

test('a series never creates more than the cap', () => {
  const days = occurrenceDays(START, { freq: 'daily', weeks: 52 })
  assert.equal(days.length, MAX_OCCURRENCES)
})

test('describeRecurrence says it in words', () => {
  assert.equal(describeRecurrence({ freq: 'none' }), 'Não repete')
  assert.equal(describeRecurrence({ freq: 'daily', weeks: 4 }), 'Todo dia, por 4 semanas')
  assert.equal(describeRecurrence({ freq: 'weekly', weeks: 8 }, START), 'Toda quarta, por 8 semanas')
  assert.equal(describeRecurrence({ freq: 'days', days: [4, 0, 2], weeks: 4 }), 'Seg, Qua e Sex, por 4 semanas')
  assert.equal(describeRecurrence({ freq: 'days', days: [1], weeks: 2 }), 'Ter, por 2 semanas')
})

test('isValidRecurrence needs weekdays for "days" and positive weeks', () => {
  assert.equal(isValidRecurrence({ freq: 'none' }), true)
  assert.equal(isValidRecurrence({ freq: 'days', days: [], weeks: 4 }), false)
  assert.equal(isValidRecurrence({ freq: 'daily', weeks: 0 }), false)
  assert.equal(isValidRecurrence({ freq: 'weekly', weeks: 4 }), true)
})
