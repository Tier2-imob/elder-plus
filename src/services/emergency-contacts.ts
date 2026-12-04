/**
 * Rules for the account's emergency contacts (a name and a phone of someone to call in an emergency).
 * Pure (no imports), unit-tested in tests/unit/emergency-contacts.test.mjs.
 */

/** How many emergency contacts one account keeps. */
export const MAX_EMERGENCY_CONTACTS = 3

/** Can another contact be added? */
export function canAddContact(count: number): boolean {
  return count < MAX_EMERGENCY_CONTACTS
}

/**
 * Is this phone (digits only) already one of the contacts? `selfId` is the contact being edited, which
 * does not collide with itself.
 */
export function isDuplicatePhone(
  digits: string,
  existing: { id: string; phone: string }[],
  selfId?: string
): boolean {
  return existing.some((c) => c.id !== selfId && c.phone === digits)
}
