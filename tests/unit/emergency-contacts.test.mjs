import assert from 'node:assert/strict'
import { test } from 'node:test'

import { MAX_EMERGENCY_CONTACTS, canAddContact, isDuplicatePhone } from '../../src/services/emergency-contacts.ts'

test('up to the limit another contact can be added, at the limit it cannot', () => {
  assert.equal(canAddContact(0), true)
  assert.equal(canAddContact(MAX_EMERGENCY_CONTACTS - 1), true)
  assert.equal(canAddContact(MAX_EMERGENCY_CONTACTS), false)
})

const existing = [
  { id: 'a', phone: '11912345678' },
  { id: 'b', phone: '1133334444' },
]

test('the same phone is a duplicate', () => {
  assert.equal(isDuplicatePhone('11912345678', existing), true)
  assert.equal(isDuplicatePhone('11999999999', existing), false)
})

test('editing a contact does not collide with its own phone', () => {
  assert.equal(isDuplicatePhone('11912345678', existing, 'a'), false)
  assert.equal(isDuplicatePhone('1133334444', existing, 'a'), true)
})
