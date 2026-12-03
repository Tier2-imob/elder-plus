/**
 * Rules for an account's profiles (Idoso = 'elder', Família = 'family'): which are in use, which are
 * switched off, and which one is the "perfil em uso". Pure (no React, Firebase or imports), unit-tested
 * in tests/unit/profiles.test.mjs.
 *
 * A switched-off profile stays on the account but loses its powers: the account cannot create or join
 * circles with it. Circles it already has, and their data, are untouched. At least one profile always
 * stays on.
 */

type Role = 'elder' | 'family'

/** The profiles that can be used: every profile except the switched-off ones. */
export function enabledRoles(roles: Role[], inactive: Role[]): Role[] {
  return roles.filter((r) => !inactive.includes(r))
}

/** Can `role` be switched off? Only an active profile, and only when another one stays on. */
export function canDeactivate(roles: Role[], inactive: Role[], role: Role): boolean {
  const enabled = enabledRoles(roles, inactive)
  return enabled.includes(role) && enabled.length > 1
}

/**
 * The profile in use: the one the user picked when it is still on, otherwise the first one that is on.
 * Undefined only for an account with no profile on (which the rules do not allow).
 */
export function roleInUse(roles: Role[], inactive: Role[], picked?: Role): Role | undefined {
  const enabled = enabledRoles(roles, inactive)
  return picked && enabled.includes(picked) ? picked : enabled[0]
}

/**
 * The new state after switching `role` on or off. Switching off the profile in use moves "em uso" to
 * the next one that is on. Returns null when it is not allowed (the last active profile).
 */
export function withRoleActive(
  roles: Role[],
  inactive: Role[],
  picked: Role | undefined,
  role: Role,
  active: boolean
): { inactiveRoles: Role[]; activeRole: Role | undefined } | null {
  if (!roles.includes(role)) return null
  if (active) {
    return { inactiveRoles: inactive.filter((r) => r !== role), activeRole: roleInUse(roles, inactive, picked) }
  }
  if (!canDeactivate(roles, inactive, role)) return null
  const nextInactive = inactive.includes(role) ? inactive : [...inactive, role]
  return { inactiveRoles: nextInactive, activeRole: roleInUse(roles, nextInactive, picked) }
}
