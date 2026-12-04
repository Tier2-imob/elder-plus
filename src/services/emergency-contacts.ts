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

/**
 * The optional emergency contact of the signup form: both fields empty means "no contact" (the account is
 * created as if the person had chosen not to give one); a name of at least 2 letters and a valid phone
 * means a contact; anything in between is half-filled and the form asks to finish it or clear it.
 * `phoneDigits` is the phone typed, already parsed to digits, or null when it is empty or invalid.
 */
export function checkOptionalContact(name: string, phoneDigits: string | null, phoneTyped: string): 'empty' | 'ok' | 'incomplete' {
  const hasName = name.trim().length > 0
  const hasPhone = phoneTyped.trim().length > 0
  if (!hasName && !hasPhone) return 'empty'
  return name.trim().length >= 2 && phoneDigits ? 'ok' : 'incomplete'
}
