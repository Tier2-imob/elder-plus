import { classifySnapshot } from './snapshot-state'
import {
  arrayUnion,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
  type FieldValue,
  type Unsubscribe,
} from 'firebase/firestore'

import type { AccountRole } from '@/components/types'

import { db } from './config'
import type { UserProfile } from './types'

/**
 * Normalize an unknown role value to an {@link AccountRole}. Returns `raw` when it is one of
 * 'elder' | 'family'; otherwise falls back to 'family'.
 */
export function normalizeRole(raw: unknown): AccountRole {
  return raw === 'elder' || raw === 'family' ? raw : 'family'
}

/**
 * Create the users/{uid} profile document with a server timestamp.
 *
 * `termsVersion` and `termsAcceptedAt` are REQUIRED so every signup path (email + Google) records
 * LGPD consent consistently. `termsAcceptedAt` is expected to be a `serverTimestamp()` sentinel
 * supplied by the caller, so the acceptance moment is stamped by the server, not the client.
 */
export async function createProfile(
  uid: string,
  input: {
    name: string
    role: AccountRole
    email: string
    termsVersion: string
    termsAcceptedAt: FieldValue
  }
): Promise<void> {
  await setDoc(doc(db, 'users', uid), {
    name: input.name,
    role: normalizeRole(input.role),
    roles: [normalizeRole(input.role)],
    email: input.email,
    createdAt: serverTimestamp(),
    termsVersion: input.termsVersion,
    termsAcceptedAt: input.termsAcceptedAt,
  })
}

/** Read the users/{uid} profile. Returns null when the document does not exist. */
export async function getProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, 'users', uid))
  if (!snap.exists()) return null
  const data = snap.data()
  return {
    name: data.name,
    role: normalizeRole(data.role),
    roles: rolesOf(data),
    inactiveRoles: inactiveRolesOf(data),
    activeRole: activeRoleOf(data),
    email: data.email,
    photo: typeof data.photo === 'string' && data.photo ? data.photo : undefined,
    createdAt: data.createdAt ?? null,
    termsAcceptedAt: data.termsAcceptedAt ?? null,
    termsVersion: data.termsVersion ?? '',
    circleIds: circleIdsOf(data),
  }
}

/** Profiles of a users/{uid} doc: `roles`, or the single `role` of accounts created before. */
export function rolesOf(data: DocumentData | undefined): AccountRole[] {
  const roles = Array.isArray(data?.roles) ? data.roles.map(normalizeRole) : [normalizeRole(data?.role)]
  return [...new Set(roles)]
}

/** Profiles the user switched off (only ones the account has). */
export function inactiveRolesOf(data: DocumentData | undefined): AccountRole[] {
  const own = rolesOf(data)
  const inactive = Array.isArray(data?.inactiveRoles) ? data.inactiveRoles.map(normalizeRole) : []
  return [...new Set(inactive)].filter((r) => own.includes(r))
}

/** The profile in use the user picked, when it is one the account has. */
export function activeRoleOf(data: DocumentData | undefined): AccountRole | undefined {
  const raw = data?.activeRole
  return (raw === 'elder' || raw === 'family') && rolesOf(data).includes(raw) ? raw : undefined
}

/** Circles of a users/{uid} doc: `circleIds`, or the single `circleId` of accounts created before. */
export function circleIdsOf(data: DocumentData | undefined): string[] {
  if (Array.isArray(data?.circleIds)) return data.circleIds.filter((id: unknown) => typeof id === 'string')
  return typeof data?.circleId === 'string' ? [data.circleId] : []
}

/** Define a foto de perfil (data URI JPEG) ou, com `null`, a remove. */
export async function setPhoto(uid: string, photo: string | null): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { photo: photo ?? deleteField() })
}

/** Add a profile to the account (elder or family). */
export async function addRole(uid: string, role: AccountRole): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { roles: arrayUnion(role) })
}

/** Switch profiles on/off and pick the one in use (firestore.rules checks the combination). */
export async function setProfileState(
  uid: string,
  state: { inactiveRoles: AccountRole[]; activeRole: AccountRole | undefined }
): Promise<void> {
  await updateDoc(doc(db, 'users', uid), {
    inactiveRoles: state.inactiveRoles,
    activeRole: state.activeRole ?? deleteField(),
  })
}

/**
 * Subscribe to the user's circles (users/{uid}.circleIds) and profiles, so creating, joining or
 * leaving a circle, or adding a profile, reaches every screen at once.
 *
 * Only server-confirmed values are emitted: Firestore shows a local write at once and reverts it
 * if the server rejects the batch, which made the UI jump into the circle and back. Skipping
 * snapshots with pending writes keeps the screen put until the server answers.
 * `includeMetadataChanges` is required for that: the server ack only flips hasPendingWrites
 * (the data is unchanged), and without it no snapshot would follow — the screen would wait forever.
 */
export function observeMemberships(
  uid: string,
  // `roles` are the profiles that are ON (the ones that can create or join circles).
  onNext: (value: { circleIds: string[]; roles: AccountRole[]; activeRole?: AccountRole }) => void,
  onError: (error: Error) => void,
  /**
   * The profile could not be read and nothing is cached (no connection): "no circles" would be a
   * guess, so the caller shows a connection error instead. The listener stays active, so a later
   * server snapshot still arrives through `onNext` on its own once the connection is back.
   */
  onUnconfirmed: () => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    { includeMetadataChanges: true },
    (snap) => {
      const state = classifySnapshot(
        { exists: snap.exists(), fromCache: snap.metadata.fromCache, hasPendingWrites: snap.metadata.hasPendingWrites },
        { waitForServerWrites: true }
      )
      if (state === 'skip') return
      if (state === 'unconfirmed') return onUnconfirmed()
      const data = snap.data()
      const enabled = rolesOf(data).filter((r) => !inactiveRolesOf(data).includes(r))
      onNext({ circleIds: circleIdsOf(data), roles: enabled, activeRole: activeRoleOf(data) })
    },
    onError
  )
}
