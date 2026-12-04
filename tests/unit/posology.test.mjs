import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  describeSchedule,
  dosesPerWeek,
  expectedDoses,
  formatAmount,
  isDueOn,
  lastDoses,
  nextDueDay,
  scheduleOf,
  slotsOn,
  unitsPerDay,
} from '../../src/services/posology.ts'

// 02/12/2026 is a Wednesday.
const START = '2026-12-02'
const daily = { freq: 'daily', startDate: '2026-11-01' }
const med = (over = {}) => ({ times: ['07:00', '19:00'], createdDay: '2026-11-01', ...over })

test('a medication without a schedule is "todo dia", one unit per time', () => {
  const m = med()
  assert.deepEqual(scheduleOf(m).freq, 'daily')
  assert.deepEqual(slotsOn(m, START), [
    { time: '07:00', amount: 1 },
    { time: '19:00', amount: 1 },
  ])
})

test('amounts per time are used, in time order', () => {
  const m = med({ times: ['19:00', '07:00'], amounts: { '07:00': 2, '19:00': 0.5 } })
  assert.deepEqual(slotsOn(m, START), [
    { time: '07:00', amount: 2 },
    { time: '19:00', amount: 0.5 },
  ])
})

test('weekdays: due only on the chosen ones', () => {
  const s = { freq: 'days', days: [0, 2, 4], startDate: '2026-11-01' } // Mon, Wed, Fri
  assert.equal(isDueOn(s, '2026-12-02'), true) // Wed
  assert.equal(isDueOn(s, '2026-12-03'), false) // Thu
  assert.equal(isDueOn(s, '2026-12-04'), true) // Fri
  assert.deepEqual(slotsOn(med({ schedule: s }), '2026-12-03'), [])
})

test('every N days counts from the start date', () => {
  const s = { freq: 'interval', everyDays: 3, startDate: '2026-12-01' }
  assert.deepEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07'].map((d) => isDueOn(s, d)), [
    true, false, false, true, true,
  ])
})

test('nothing before the start date or after the end date', () => {
  const s = { freq: 'daily', startDate: '2026-12-02', endDate: '2026-12-04' }
  assert.deepEqual(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05'].map((d) => isDueOn(s, d)), [false, true, true, false])
})

test('nextDueDay finds the next due day, or null when the treatment is over', () => {
  const s = { freq: 'days', days: [0], startDate: '2026-11-01' } // Mondays
  assert.equal(nextDueDay(med({ schedule: s }), '2026-12-02'), '2026-12-07')
  assert.equal(nextDueDay(med({ schedule: s }), '2026-12-07'), '2026-12-07')
  const over = { freq: 'daily', startDate: '2026-11-01', endDate: '2026-12-01' }
  assert.equal(nextDueDay(med({ schedule: over }), '2026-12-02'), null)
})

test('doses and units per week/day follow the schedule', () => {
  const m = med({ amounts: { '07:00': 2, '19:00': 1 } }) // 3 units a day, 2 doses a day
  assert.equal(dosesPerWeek(m), 14)
  assert.equal(unitsPerDay(m), 3)
  const three = med({ schedule: { freq: 'days', days: [0, 2, 4], startDate: '2026-11-01' } })
  assert.equal(dosesPerWeek(three), 6)
  assert.equal(Math.round(unitsPerDay(three) * 100) / 100, 0.86) // 2 units on 3 of 7 days
  const every2 = med({ times: ['08:00'], schedule: { freq: 'interval', everyDays: 2, startDate: '2026-11-01' } })
  assert.equal(dosesPerWeek(every2), 3.5)
})

test('describeSchedule says it in words', () => {
  assert.equal(describeSchedule(daily), 'Todo dia')
  assert.equal(describeSchedule({ freq: 'days', days: [4, 0, 2], startDate: START }), 'Seg, Qua e Sex')
  assert.equal(describeSchedule({ freq: 'interval', everyDays: 3, startDate: START }), 'A cada 3 dias')
  assert.equal(describeSchedule({ freq: 'daily', startDate: START, endDate: '2026-12-20' }), 'Todo dia · até 20/12')
})

test('formatAmount uses a comma and drops useless zeros', () => {
  assert.equal(formatAmount(1), '1')
  assert.equal(formatAmount(0.5), '0,5')
  assert.equal(formatAmount(2.5), '2,5')
})

// Wednesday 02/12/2026, 10:00. The medication is taken at 07:00 and 19:00.
const NOW = new Date(2026, 11, 2, 10, 0)

test('expectedDoses leaves out the doses whose time has not come, and nothing before the first day', () => {
  const m = med({ createdDay: '2026-12-01' })
  assert.deepEqual(expectedDoses(m, NOW).map((d) => `${d.dayKey} ${d.time}`), [
    '2026-12-01 07:00',
    '2026-12-01 19:00',
    '2026-12-02 07:00',
  ])
})

test('lastDoses: each dose with what became of it, newest first', () => {
  const m = med({ createdDay: '2026-11-30' })
  const records = [
    { date: '2026-12-02', time: '07:00', state: 'atrasou', recordedAt: new Date(2026, 11, 2, 8, 10) },
    { date: '2026-12-01', time: '07:00', state: 'tomou', recordedAt: new Date(2026, 11, 1, 7, 0) },
    { date: '2026-12-01', time: '19:00', state: 'nao-tomou', recordedAt: new Date(2026, 11, 1, 19, 30) },
  ]
  const rows = lastDoses(m, records, NOW, 10)
  assert.deepEqual(rows.map((r) => `${r.dayKey} ${r.time} ${r.status} ${r.tookAt}`), [
    '2026-12-02 07:00 atrasou 08:10',
    '2026-12-01 19:00 nao-tomou null',
    '2026-12-01 07:00 tomou 07:00',
    '2026-11-30 19:00 sem-registro null',
    '2026-11-30 07:00 sem-registro null',
  ])
})

test('lastDoses keeps only the most recent ones', () => {
  const m = med({ createdDay: '2026-11-01' })
  const rows = lastDoses(m, [], NOW, 10)
  assert.equal(rows.length, 10)
  assert.equal(rows[0].dayKey, '2026-12-02')
})

test('a registered dose the schedule no longer expects is still shown', () => {
  const m = med({ times: ['08:00'], createdDay: '2026-12-01' })
  const records = [{ date: '2026-12-01', time: '07:00', state: 'tomou', recordedAt: new Date(2026, 11, 1, 7, 5) }]
  const rows = lastDoses(m, records, NOW, 10)
  assert.ok(rows.some((r) => r.dayKey === '2026-12-01' && r.time === '07:00' && r.status === 'tomou'))
})

test('doses on a day the medication is not taken are not expected', () => {
  const m = med({ createdDay: '2026-11-25', schedule: { freq: 'days', days: [2], startDate: '2026-11-25' } }) // Wednesdays
  const days = new Set(expectedDoses(m, NOW).map((d) => d.dayKey))
  assert.deepEqual([...days].sort(), ['2026-11-25', '2026-12-02'])
})
