import assert from 'node:assert/strict'
import { test } from 'node:test'

import { canDeactivate, enabledRoles, roleInUse, withRoleActive } from '../../src/services/profiles.ts'

const BOTH = ['family', 'elder']

test('enabledRoles leaves out the switched-off ones', () => {
  assert.deepEqual(enabledRoles(BOTH, []), ['family', 'elder'])
  assert.deepEqual(enabledRoles(BOTH, ['elder']), ['family'])
})

test('the last active profile cannot be switched off', () => {
  assert.equal(canDeactivate(BOTH, [], 'elder'), true)
  assert.equal(canDeactivate(BOTH, ['elder'], 'family'), false)
  assert.equal(canDeactivate(['family'], [], 'family'), false)
})

test('only an active profile can be switched off', () => {
  assert.equal(canDeactivate(BOTH, ['elder'], 'elder'), false)
})

test('roleInUse is the picked profile while it is on, else the first one on', () => {
  assert.equal(roleInUse(BOTH, [], 'elder'), 'elder')
  assert.equal(roleInUse(BOTH, ['elder'], 'elder'), 'family')
  assert.equal(roleInUse(BOTH, [], undefined), 'family')
  assert.equal(roleInUse(['elder'], [], 'family'), 'elder')
})

test('switching off the profile in use moves "em uso" to the other one', () => {
  const next = withRoleActive(BOTH, [], 'elder', 'elder', false)
  assert.deepEqual(next, { inactiveRoles: ['elder'], activeRole: 'family' })
})

test('switching off a profile that is not in use keeps the pick', () => {
  const next = withRoleActive(BOTH, [], 'elder', 'family', false)
  assert.deepEqual(next, { inactiveRoles: ['family'], activeRole: 'elder' })
})

test('switching on a profile brings it back', () => {
  const next = withRoleActive(BOTH, ['elder'], 'family', 'elder', true)
  assert.deepEqual(next, { inactiveRoles: [], activeRole: 'family' })
})

test('refused: switching off the last profile, or one the account does not have', () => {
  assert.equal(withRoleActive(BOTH, ['elder'], 'family', 'family', false), null)
  assert.equal(withRoleActive(['family'], [], 'family', 'elder', true), null)
})
