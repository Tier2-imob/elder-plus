import assert from 'node:assert/strict'
import { test } from 'node:test'

import { dateKey, dayLabel, msUntilMidnight, parseDateKey, resolveDayKey, weekDays } from '../../src/services/week.ts'

test('dateKey is the local calendar day, zero-padded', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
  assert.equal(dateKey(new Date(2026, 10, 12, 0, 0)), '2026-11-12')
})

test('parseDateKey accepts real dates only', () => {
  assert.equal(dateKey(parseDateKey('2026-11-12')), '2026-11-12')
  assert.equal(parseDateKey('2026-02-30'), null)
  assert.equal(parseDateKey('wed'), null)
  assert.equal(parseDateKey('2026-1-2'), null)
})

test('the week goes Monday to Sunday around the date, whatever day it is', () => {
  // 12/11/2026 is a Thursday.
  const week = weekDays(new Date(2026, 10, 12, 15, 30))
  assert.deepEqual(week.map((d) => d.key), [
    '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15',
  ])
  assert.equal(week[0].short, 'Seg')
  assert.equal(week[3].full, 'Quinta-feira')
  assert.equal(week[3].date, '12')
  // Sunday and Monday belong to the right weeks.
  assert.equal(weekDays(new Date(2026, 10, 15))[0].key, '2026-11-09')
  assert.equal(weekDays(new Date(2026, 10, 9))[0].key, '2026-11-09')
})

test('the week crosses months and years', () => {
  const week = weekDays(new Date(2026, 11, 31)) // Thursday
  assert.equal(week[0].key, '2026-12-28')
  assert.equal(week[6].key, '2027-01-03')
})

test('dayLabel names the weekday and the date', () => {
  assert.equal(dayLabel('2026-11-12'), 'Quinta-feira, 12/11')
  assert.equal(dayLabel('lixo'), 'lixo')
})

test('legacy weekday keys land on that day of the current week', () => {
  const now = new Date(2026, 10, 12) // Thursday
  assert.equal(resolveDayKey('mon', now), '2026-11-09')
  assert.equal(resolveDayKey('wed', now), '2026-11-11')
  assert.equal(resolveDayKey('sun', now), '2026-11-15')
  assert.equal(resolveDayKey('2026-11-20', now), '2026-11-20')
})

test('msUntilMidnight counts to the next local midnight', () => {
  assert.equal(msUntilMidnight(new Date(2026, 10, 12, 23, 59, 0)), 60_000)
  assert.equal(msUntilMidnight(new Date(2026, 10, 12, 0, 0, 0)), 86_400_000)
})

test('monthGrid starts on the right weekday, Monday first', async () => {
  const { monthGrid } = await import('../../src/services/week.ts')
  // November 2026 starts on a Sunday: six blank cells, then 30 days.
  const nov = monthGrid(2026, 10)
  assert.equal(nov.slice(0, 6).every((c) => c === null), true)
  assert.equal(nov[6], '2026-11-01')
  assert.equal(nov.length, 6 + 30)
  // A month that starts on a Monday has no blanks; February 2028 is a leap month.
  assert.equal(monthGrid(2026, 5)[0], '2026-06-01')
  assert.equal(monthGrid(2028, 1).filter(Boolean).length, 29)
})

test('nextDays: hoje primeiro e mais 6 dias, atravessando o fim do mês', async () => {
  const { nextDays } = await import('../../src/services/week.ts')
  const days = nextDays(new Date(2026, 11, 29, 15, 30))
  assert.equal(days.length, 7)
  assert.deepEqual(days.map((d) => d.key), ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'])
  assert.equal(days[0].full, 'Terça-feira')
  assert.equal(days[6].short, 'Seg')
})
