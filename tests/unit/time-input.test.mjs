import assert from 'node:assert/strict'
import { test } from 'node:test'

import { maskTime, parseTimeInput } from '../../src/services/time-input.ts'

test('maskTime keeps two digits for the hour and puts the colon after them', () => {
  assert.equal(maskTime('1'), '1')
  assert.equal(maskTime('09'), '09')
  assert.equal(maskTime('093'), '09:3')
  assert.equal(maskTime('0930'), '09:30')
  assert.equal(maskTime('09:30'), '09:30')
  assert.equal(maskTime('09301'), '09:30')
  assert.equal(maskTime('ab1c2'), '12')
})

test('maskTime reads a lone hour digit before the colon as 0H', () => {
  assert.equal(maskTime('9:'), '09')
  assert.equal(maskTime('9:30'), '09:30')
})

test('maskTime never lets an impossible time be typed', () => {
  assert.equal(maskTime('5'), '05') // a first hour digit above 2 means 0H
  assert.equal(maskTime('51:99'), '05:19')
  assert.equal(maskTime('25'), '2') // after a 2 the hour digit is at most 3
  assert.equal(maskTime('24'), '2')
  assert.equal(maskTime('23'), '23')
  assert.equal(maskTime('1260'), '12:0') // the first minute digit is at most 5
  assert.equal(maskTime('2359'), '23:59')
  assert.equal(maskTime('0099'), '00')
})

test('parseTimeInput reads full times and bare hours', () => {
  assert.equal(parseTimeInput('09:30'), '09:30')
  assert.equal(parseTimeInput('0930'), '09:30')
  assert.equal(parseTimeInput('9:30'), '09:30')
  assert.equal(parseTimeInput('9'), '09:00')
  assert.equal(parseTimeInput('21'), '21:00')
  assert.equal(parseTimeInput('2359'), '23:59')
  assert.equal(parseTimeInput('00:00'), '00:00')
})

test('parseTimeInput refuses empty, incomplete and impossible times', () => {
  for (const text of ['', ' ', 'abc', '24:00', '2400', '12:60', '1260', '99', '09:3', '12345']) {
    assert.equal(parseTimeInput(text), null, text)
  }
})

import { joinTime, parseWheelEntry, sortedTimes, splitTime } from '../../src/services/time-input.ts'

test('parseWheelEntry reads what was typed over one wheel, or refuses it', () => {
  assert.equal(parseWheelEntry('7', 23), 7)
  assert.equal(parseWheelEntry('07', 23), 7)
  assert.equal(parseWheelEntry('23', 23), 23)
  assert.equal(parseWheelEntry('24', 23), null)
  assert.equal(parseWheelEntry('59', 59), 59)
  assert.equal(parseWheelEntry('60', 59), null)
  assert.equal(parseWheelEntry('', 59), null)
  assert.equal(parseWheelEntry('123', 59), null)
  assert.equal(parseWheelEntry('0', 59), 0)
})

test('joinTime and splitTime go back and forth', () => {
  assert.equal(joinTime(9, 5), '09:05')
  assert.equal(joinTime(21, 30), '21:30')
  assert.deepEqual(splitTime('09:05'), { hour: 9, minute: 5 })
  assert.deepEqual(splitTime('9'), { hour: 9, minute: 0 })
  assert.equal(splitTime('25:00'), null)
  assert.equal(splitTime(''), null)
  assert.equal(splitTime(null), null)
})

test('sortedTimes orders the times and drops repeats', () => {
  assert.deepEqual(sortedTimes(['21:00', '08:00', '14:30', '08:00']), ['08:00', '14:30', '21:00'])
})
