import assert from 'node:assert/strict'
import { test } from 'node:test'

import { groupMedications } from '../../src/services/medication-groups.ts'

const LOW = 5
const med = (id, times, stock = 30, taken = []) => ({
  id,
  slots: times.map((time) => ({ time })),
  stock,
  today: taken.map((time) => ({ time })),
})
const ids = (list) => list.map((m) => m.id)

test('medications with a dose still to take today come first, the one due first at the top', () => {
  const g = groupMedications([med('late', ['20:00']), med('early', ['07:00']), med('mid', ['12:00'])], LOW)
  assert.deepEqual(ids(g.today), ['early', 'mid', 'late'])
  assert.deepEqual(g.lowStock, [])
  assert.deepEqual(g.others, [])
})

test('an overdue dose (not registered yet) still counts as for today, and comes first', () => {
  const g = groupMedications([med('b', ['18:00']), med('a', ['06:00'])], LOW)
  assert.deepEqual(ids(g.today), ['a', 'b'])
})

test('only the unregistered slots decide: the next pending one orders the group', () => {
  const g = groupMedications([med('x', ['07:00', '19:00'], 30, ['07:00']), med('y', ['12:00'])], LOW)
  assert.deepEqual(ids(g.today), ['y', 'x'])
})

test('with every dose of today registered, a medication leaves the first group', () => {
  const g = groupMedications([med('done', ['07:00'], 30, ['07:00']), med('todo', ['08:00'])], LOW)
  assert.deepEqual(ids(g.today), ['todo'])
  assert.deepEqual(ids(g.others), ['done'])
})

test('low stock comes second (lowest first), but only for those not due today', () => {
  const g = groupMedications(
    [
      med('low-due', ['09:00'], 2),
      med('low-done-3', ['07:00'], 3, ['07:00']),
      med('low-done-1', ['07:00'], 1, ['07:00']),
      med('ok-done', ['07:00'], 30, ['07:00']),
    ],
    LOW
  )
  assert.deepEqual(ids(g.today), ['low-due'])
  assert.deepEqual(ids(g.lowStock), ['low-done-1', 'low-done-3'])
  assert.deepEqual(ids(g.others), ['ok-done'])
})

test('the threshold is inclusive, and no stock counts as low', () => {
  const g = groupMedications([med('edge', [], 5), med('empty', [], 0), med('fine', [], 6)], LOW)
  assert.deepEqual(ids(g.lowStock), ['empty', 'edge'])
  assert.deepEqual(ids(g.others), ['fine'])
})

test('a medication without scheduled times is never "for today"', () => {
  const g = groupMedications([med('none', [], 30)], LOW)
  assert.deepEqual(g.today, [])
  assert.deepEqual(ids(g.others), ['none'])
})

test('ties keep the incoming order', () => {
  const g = groupMedications([med('first', ['08:00']), med('second', ['08:00'])], LOW)
  assert.deepEqual(ids(g.today), ['first', 'second'])
})
