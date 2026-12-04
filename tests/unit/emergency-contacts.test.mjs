import assert from 'node:assert/strict'
import { test } from 'node:test'

import { MAX_EMERGENCY_CONTACTS, canAddContact, checkOptionalContact, isDuplicatePhone } from '../../src/services/emergency-contacts.ts'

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

test('the signup contact is optional: empty fields mean no contact', () => {
  assert.equal(checkOptionalContact('', null, ''), 'empty')
  assert.equal(checkOptionalContact('   ', null, '  '), 'empty')
})

test('the signup contact needs both a name and a valid phone', () => {
  assert.equal(checkOptionalContact('Ana', '11912345678', '(11) 91234-5678'), 'ok')
  assert.equal(checkOptionalContact('Ana', null, ''), 'incomplete')
  assert.equal(checkOptionalContact('', '11912345678', '(11) 91234-5678'), 'incomplete')
  assert.equal(checkOptionalContact('A', '11912345678', '(11) 91234-5678'), 'incomplete')
  assert.equal(checkOptionalContact('Ana', null, '(11) 9123'), 'incomplete')
})
