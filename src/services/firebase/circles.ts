import { getRandomBytes } from 'expo-crypto'

import { deleteAllDocuments } from './documents'
import { deleteAllTaskProofs } from './tasks'
import {
  arrayRemove,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'

import {
  ALL_PERMISSIONS,
  CIRCLE_LIMITS,
  type CircleRole,
  type PermissionKey,
} from '@/components/care/types'
import type { AccountRole } from '@/components/types'
import {
  checkAccountCanJoin,
  checkCanInvite,
  checkInviteUsable,
  canManage,
  circleError,
  countEmergencyContacts,
  makeInviteCode,
  normalizePhone,
  withImpliedPermissions,
} from '@/services/circle-rules'

import { db } from './config'
import { classifySnapshot, type SnapshotState } from './snapshot-state'
import type { CircleDoc, CircleMemberDoc, InviteDoc, PersonDoc } from './types'

/**
 * Care circle I/O: circles/{circleId}, circles/{circleId}/members/{uid}, invites/{code} and the
 * users/{uid}.circleId pointer ("one circle per user"). Every multi-document change is a single
 * writeBatch because firestore.rules validates the documents against each other (getAfter /
 * existsAfter): e.g. accepting an invite must create the member, mark the invite used, set the
 * user's circleId and bump memberCount together.
 *
 * The data collections (tasks, medications, ...) move under the circle in a later step.
 */

const circleRef = (circleId: string) => doc(db, 'circles', circleId)
const memberRef = (circleId: string, uid: string) => doc(db, 'circles', circleId, 'members', uid)
const inviteRef = (code: string) => doc(db, 'invites', code)
const userRef = (uid: string) => doc(db, 'users', uid)
const personRef = (personId: string) => doc(db, 'persons', personId)

/**
 * users/{uid} change adding `circleId` to the user's circles. Written as the full list, with the new
 * id last (firestore.rules checks exactly that), from the list the app knows; a stale list is
 * refused by the rules rather than dropping a circle. Also drops the pre-multi-circle `circleId`.
 */
const joinCircleIds = (currentCircleIds: string[], circleId: string) => ({
  circleIds: [...currentCircleIds.filter((id) => id !== circleId), circleId],
  circleId: deleteField(),
})

/** users/{uid} change removing `circleId` from the user's circles. */
const leaveCircleIds = (circleId: string) => ({ circleIds: arrayRemove(circleId), circleId: deleteField() })

// 'estimate' so docs written on this device show a local time while the server stamp is pending.
function toCircle(snap: DocumentSnapshot<DocumentData>): CircleDoc | null {
  if (!snap.exists()) return null
  const data = snap.data({ serverTimestamps: 'estimate' })
  return {
    id: snap.id,
    subject: { name: data.subject?.name ?? '', uid: data.subject?.uid ?? null },
    subjectId: typeof data.subjectId === 'string' ? data.subjectId : null,
    createdBy: data.createdBy,
    createdAt: data.createdAt ?? null,
    memberCount: data.memberCount ?? 0,
    emergencyCount: data.emergencyCount ?? 0,
    consent: {
      by: data.consent?.by ?? data.createdBy,
      at: data.consent?.at ?? null,
      version: data.consent?.version ?? '',
    },
    status: data.status === 'inativo' ? 'inativo' : 'ativo',
    inactivatedAt: data.inactivatedAt ?? null,
    inactivatedBy: data.inactivatedBy ?? null,
  }
}

function toPerson(snap: DocumentSnapshot<DocumentData>): PersonDoc | null {
  if (!snap.exists()) return null
  const data = snap.data({ serverTimestamps: 'estimate' })
  return {
    id: snap.id,
    name: data.name ?? '',
    uid: data.uid ?? null,
    circleId: data.circleId,
    createdBy: data.createdBy,
    createdAt: data.createdAt ?? null,
    status: data.status === 'inativo' ? 'inativo' : 'ativo',
    birthDate: typeof data.birthDate === 'string' ? data.birthDate : null,
    phone: typeof data.phone === 'string' ? data.phone : null,
  }
}

function toMember(snap: DocumentSnapshot<DocumentData>): CircleMemberDoc | null {
  if (!snap.exists()) return null
  const data = snap.data({ serverTimestamps: 'estimate' })
  return {
    uid: snap.id,
    name: data.name ?? '',
    role: data.role,
    label: data.label ?? null,
    permissions: data.permissions ?? [],
    status: data.status,
    phone: data.phone ?? null,
    invitedBy: data.invitedBy ?? null,
    inviteCode: data.inviteCode ?? null,
    joinedAt: data.joinedAt ?? null,
    lastAccess: data.lastAccess ?? null,
    consent: { at: data.consent?.at ?? null, version: data.consent?.version ?? '' },
  }
}

function toInvite(snap: DocumentSnapshot<DocumentData>): InviteDoc | null {
  if (!snap.exists()) return null
  const data = snap.data({ serverTimestamps: 'estimate' })
  return {
    code: snap.id,
    circleId: data.circleId,
    circleName: data.circleName ?? '',
    role: data.role,
    label: data.label ?? null,
    permissions: data.permissions ?? [],
    createdBy: data.createdBy,
    createdByName: data.createdByName ?? '',
    createdAt: data.createdAt ?? null,
    expiresAt: data.expiresAt,
    usedBy: data.usedBy ?? null,
    usedAt: data.usedAt ?? null,
    revoked: data.revoked === true,
  }
}

// ─── Leitura ───────────────────────────────────────────────────────────────────

export async function getCircle(circleId: string): Promise<CircleDoc | null> {
  return toCircle(await getDoc(circleRef(circleId)))
}

export function observeCircle(
  circleId: string,
  onNext: (circle: CircleDoc | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(circleRef(circleId), (snap) => onNext(toCircle(snap)), onError)
}

/** The assisted person (name, birth date, phone), live. Readable by the circle's members. */
export function observePerson(
  personId: string,
  onNext: (person: PersonDoc | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(personRef(personId), (snap) => onNext(toPerson(snap)), onError)
}

/** All members (active and pending). Readable by active members; a pending member only reads itself. */
export function observeMembers(
  circleId: string,
  onNext: (members: CircleMemberDoc[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'circles', circleId, 'members'),
    (snap) => onNext(snap.docs.map((d) => toMember(d)).filter((m): m is CircleMemberDoc => m !== null)),
    onError
  )
}

/**
 * Subscribe to the signed-in user's own member doc (readable even while pending). The member is null
 * when the doc is gone; `state` is 'ready' when that is trustworthy and 'unconfirmed' when nothing
 * could be read (offline, nothing cached) — see classifySnapshot.
 */
export function observeOwnMember(
  circleId: string,
  uid: string,
  onNext: (member: CircleMemberDoc | null, state: SnapshotState) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    memberRef(circleId, uid),
    (snap) =>
      onNext(
        toMember(snap),
        classifySnapshot({
          exists: snap.exists(),
          fromCache: snap.metadata.fromCache,
          hasPendingWrites: snap.metadata.hasPendingWrites,
        })
      ),
    onError
  )
}

/**
 * Clear a users/{uid}.circleId left behind after a manager removed or rejected the user (the
 * manager cannot write another user's profile): the user simply has no circle again.
 */
export async function clearStaleCircle(uid: string, circleId: string): Promise<void> {
  await updateDoc(userRef(uid), leaveCircleIds(circleId))
}

// ─── Criação ───────────────────────────────────────────────────────────────────

/**
 * Create a circle. `forSelf` (elder profile): the user is the titular (assisted person) of their
 * own circle; otherwise they become the admin of a circle around `subjectName`, a managed person
 * without an account. The assisted person is created as persons/{id} in the same batch, and the
 * creator's consent declaration is stamped by the server.
 */
export async function createCircle(input: {
  uid: string
  name: string
  roles: AccountRole[]
  currentCircleIds: string[]
  /** Circles in `currentCircleIds` that are not inactive (the product limit counts only these). */
  activeCircleCount: number
  forSelf: boolean
  subjectName?: string
  /** The assisted person's optional data: "YYYY-MM-DD" and digits with the area code. */
  birthDate?: string | null
  phone?: string | null
  consentVersion: string
}): Promise<string> {
  const blocked = checkAccountCanJoin(input.roles, input.currentCircleIds, undefined, input.activeCircleCount)
  if (blocked) throw circleError(blocked)
  if (input.forSelf && !input.roles.includes('elder')) throw circleError('circle/not-allowed')

  const isTitular = input.forSelf
  const subject = {
    name: isTitular ? input.name : (input.subjectName ?? '').trim(),
    uid: isTitular ? input.uid : null,
  }
  const ref = doc(collection(db, 'circles'))
  const person = doc(collection(db, 'persons'))
  const batch = writeBatch(db)
  batch.set(person, {
    name: subject.name,
    uid: subject.uid,
    birthDate: input.birthDate ?? null,
    phone: input.phone ?? null,
    circleId: ref.id,
    createdBy: input.uid,
    createdAt: serverTimestamp(),
  })
  batch.set(ref, {
    subject,
    subjectId: person.id,
    createdBy: input.uid,
    createdAt: serverTimestamp(),
    memberCount: 1,
    emergencyCount: 0,
    consent: { by: input.uid, at: serverTimestamp(), version: input.consentVersion },
  })
  batch.set(memberRef(ref.id, input.uid), {
    name: input.name,
    role: (isTitular ? 'titular' : 'admin') satisfies CircleRole,
    label: null,
    // Everything except `emergencia`: being an emergency contact needs a phone and is granted later.
    permissions: ALL_PERMISSIONS.filter((p) => p !== 'emergencia'),
    status: 'ativo',
    phone: null,
    invitedBy: null,
    inviteCode: null,
    joinedAt: serverTimestamp(),
    lastAccess: serverTimestamp(),
    consent: { at: serverTimestamp(), version: input.consentVersion },
  })
  batch.update(userRef(input.uid), joinCircleIds(input.currentCircleIds, ref.id))
  await batch.commit()
  return ref.id
}

// ─── Convites ──────────────────────────────────────────────────────────────────

/** Issue a single-use invite valid for CIRCLE_LIMITS.inviteValidityDays. Returns the code. */
export async function createInvite(input: {
  circle: CircleDoc
  actor: CircleMemberDoc
  role: CircleRole
  label?: string
  permissions: PermissionKey[]
}): Promise<string> {
  // `emergencia` is never granted by invite: it needs a phone and counts against the 3-contact
  // limit, which the accept batch cannot update — it is set later when editing the member.
  const permissions = withImpliedPermissions(
    (input.role === 'titular' ? ALL_PERMISSIONS : input.permissions).filter((p) => p !== 'emergencia')
  )
  const blocked = checkCanInvite(input.actor, input.circle, input.role, permissions)
  if (blocked) throw circleError(blocked)

  // A collision is astronomically unlikely, but writing over an existing code would be an update
  // (rejected by the rules), so pick a free one first.
  let code = makeInviteCode(getRandomBytes)
  for (let attempt = 0; attempt < 3 && (await getDoc(inviteRef(code))).exists(); attempt++) {
    code = makeInviteCode(getRandomBytes)
  }

  const validityMs = CIRCLE_LIMITS.inviteValidityDays * 24 * 60 * 60 * 1000
  await setDoc(inviteRef(code), {
    circleId: input.circle.id,
    circleName: input.circle.subject.name,
    role: input.role,
    label: input.label?.trim() || null,
    permissions,
    createdBy: input.actor.uid,
    createdByName: input.actor.name,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + validityMs),
    usedBy: null,
    usedAt: null,
    revoked: false,
  })
  return code
}

export async function getInvite(code: string): Promise<InviteDoc | null> {
  return toInvite(await getDoc(inviteRef(code)))
}

/** Invites issued for the circle (managers only), newest first. */
export async function listCircleInvites(circleId: string): Promise<InviteDoc[]> {
  const snap = await getDocs(query(collection(db, 'invites'), where('circleId', '==', circleId)))
  return snap.docs
    .map((d) => toInvite(d))
    .filter((i): i is InviteDoc => i !== null)
    .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
}

export async function revokeInvite(code: string): Promise<void> {
  await updateDoc(inviteRef(code), { revoked: true })
}

/**
 * Accept an invite: the user joins as `pendente` (sees nothing until a manager approves), the
 * invite is consumed and the user's circleId is set — all in one batch. Fails fast with a
 * circle/* error code for the cases the acceptance screen explains.
 */
export async function acceptInvite(input: {
  uid: string
  name: string
  roles: AccountRole[]
  currentCircleIds: string[]
  activeCircleCount: number
  code: string
  consentVersion: string
}): Promise<InviteDoc> {
  const invite = await getInvite(input.code)
  const unusable = checkInviteUsable(invite)
  if (unusable || !invite) throw circleError(unusable ?? 'circle/invite-not-found')
  const blocked = checkAccountCanJoin(input.roles, input.currentCircleIds, invite.circleId, input.activeCircleCount)
  if (blocked) throw circleError(blocked)

  const batch = writeBatch(db)
  batch.set(memberRef(invite.circleId, input.uid), {
    name: input.name,
    role: invite.role,
    label: invite.label,
    permissions: invite.permissions,
    status: 'pendente',
    phone: null,
    invitedBy: invite.createdBy,
    inviteCode: invite.code,
    joinedAt: serverTimestamp(),
    lastAccess: serverTimestamp(),
    consent: { at: serverTimestamp(), version: input.consentVersion },
  })
  batch.update(inviteRef(invite.code), { usedBy: input.uid, usedAt: serverTimestamp() })
  batch.update(userRef(input.uid), joinCircleIds(input.currentCircleIds, invite.circleId))
  batch.update(circleRef(invite.circleId), { memberCount: increment(1) })
  await batch.commit()
  return invite
}

// ─── Gestão de membros (quem tem gerenciar-membros) ───────────────────────────

/**
 * Approve a pending member. Approving a titular invite links the account to the circle's subject
 * and to the persons/{subjectId} entity (the managed person becomes a person with an account).
 */
export async function approveMember(circle: CircleDoc, member: CircleMemberDoc): Promise<void> {
  const batch = writeBatch(db)
  batch.update(memberRef(circle.id, member.uid), { status: 'ativo' })
  if (member.role === 'titular') {
    batch.update(circleRef(circle.id), { 'subject.uid': member.uid })
    if (circle.subjectId) batch.update(personRef(circle.subjectId), { uid: member.uid })
  }
  await batch.commit()
}

/**
 * Reject a pending member or remove an active one. Their users/{uid}.circleId cannot be written
 * by the manager; `clearStaleCircle` clears it on the removed user's next access.
 *
 * `emergencyCount` is recounted from the member list (`members`, everyone in the circle) instead of
 * decremented: circles created before this recount started with the creator holding `emergencia`
 * but a count of 0, and incrementing would carry that error forever.
 */
export async function removeMember(
  circleId: string,
  member: CircleMemberDoc,
  members: CircleMemberDoc[]
): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(memberRef(circleId, member.uid))
  batch.update(circleRef(circleId), {
    memberCount: increment(-1),
    emergencyCount: countEmergencyContacts(members, member.uid),
  })
  await batch.commit()
}

/**
 * Change another member's role, label and permissions (editar implies ver). Becoming an emergency
 * contact needs the member's phone and a free slot (CIRCLE_LIMITS.maxEmergencyContacts); the
 * circle's `emergencyCount` is rewritten from the actual members.
 */
export async function updateMember(
  circle: CircleDoc,
  member: CircleMemberDoc,
  changes: { role: CircleRole; label: string | null; permissions: PermissionKey[] },
  members: CircleMemberDoc[]
): Promise<void> {
  const permissions = withImpliedPermissions(changes.permissions)
  const isEmergency = permissions.includes('emergencia')
  const others = countEmergencyContacts(members, member.uid)
  if (isEmergency && !member.permissions.includes('emergencia')) {
    if (!member.phone) throw circleError('circle/emergency-needs-phone')
    if (others >= CIRCLE_LIMITS.maxEmergencyContacts) throw circleError('circle/emergency-full')
  }

  const batch = writeBatch(db)
  batch.update(memberRef(circle.id, member.uid), {
    role: changes.role,
    label: changes.label?.trim() || null,
    permissions,
  })
  batch.update(circleRef(circle.id), { emergencyCount: Math.min(others + (isEmergency ? 1 : 0), CIRCLE_LIMITS.maxEmergencyContacts) })
  await batch.commit()
}

// ─── O próprio membro ──────────────────────────────────────────────────────────

/**
 * Leave the circle (never the titular; the last manager must transfer first — see canLeave). The
 * rules only let a leaver lower `emergencyCount` by one, so it is decremented — clamped at 0 for
 * circles whose count was never raised for the creator.
 */
export async function leaveCircle(circle: CircleDoc, member: CircleMemberDoc): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(memberRef(circle.id, member.uid))
  batch.update(circleRef(circle.id), {
    memberCount: increment(-1),
    emergencyCount: Math.max(0, circle.emergencyCount - (member.permissions.includes('emergencia') ? 1 : 0)),
  })
  batch.update(userRef(member.uid), leaveCircleIds(circle.id))
  await batch.commit()
}

/**
 * Inactivate a circle (every document stays in the database; it becomes read-only) or reactivate
 * it. The assisted person's persons/{id} doc mirrors the status in the same batch. Only a manager
 * can do either (firestore.rules).
 */
export async function setCircleActive(circle: CircleDoc, actor: CircleMemberDoc, active: boolean): Promise<void> {
  if (!canManage(actor)) throw circleError('circle/not-allowed')
  const change = active
    ? { status: 'ativo', inactivatedAt: deleteField(), inactivatedBy: deleteField() }
    : { status: 'inativo', inactivatedAt: serverTimestamp(), inactivatedBy: actor.uid }
  const batch = writeBatch(db)
  batch.update(circleRef(circle.id), change)
  if (circle.subjectId) batch.update(personRef(circle.subjectId), change)
  await batch.commit()
}

/**
 * Update the assisted person's data. The name lives in two places (the person and the circle's
 * `subject`), so both are written in one batch — the rules refuse one without the other. Only a
 * manager of an active circle can do this (firestore.rules).
 */
export async function updatePerson(
  circle: CircleDoc,
  actor: CircleMemberDoc,
  data: { name: string; birthDate: string | null; phone: string | null }
): Promise<void> {
  if (!canManage(actor)) throw circleError('circle/not-allowed')
  const name = data.name.trim()
  const batch = writeBatch(db)
  if (circle.subjectId) {
    batch.update(personRef(circle.subjectId), { name, birthDate: data.birthDate, phone: data.phone })
  }
  if (name !== circle.subject.name) batch.update(circleRef(circle.id), { 'subject.name': name })
  await batch.commit()
}

// Firestore allows 500 writes per batch.
const DELETES_PER_BATCH = 400

/**
 * Leave a circle you are alone in: there is nobody left to care, so the circle and all its data
 * (tasks, medications, doses, pending requests, open invites) go away. Allowed for the titular
 * with an account, or a manager when the titular is nominal (firestore.rules → circles delete).
 *
 * The data goes first, while the caller is still a member (the rules check membership); the last
 * batch then revokes the open invites, removes pending requests, deletes the circle, the caller's
 * own member doc (the titular's too, in the same batch as the circle: it holds name and phone) and
 * clears users/{uid}.circleId — all together, so the user is never left pointing at half a circle.
 */
export async function dissolveCircle(
  circle: CircleDoc,
  me: CircleMemberDoc,
  members: CircleMemberDoc[]
): Promise<void> {
  // Prontuário primeiro: os arquivos do Storage só se apagam enquanto ainda há permissão de membro.
  await deleteAllDocuments(circle.id)
  await deleteAllTaskProofs(circle.id)

  for (const name of ['tasks', 'medications', 'medicationDoses', 'healthCards', 'notes', 'directNotes'] as const) {
    const snap = await getDocs(collection(db, 'circles', circle.id, name))
    for (let i = 0; i < snap.docs.length; i += DELETES_PER_BATCH) {
      const batch = writeBatch(db)
      snap.docs.slice(i, i + DELETES_PER_BATCH).forEach((d) => batch.delete(d.ref))
      await batch.commit()
    }
  }

  const openInvites = (await listCircleInvites(circle.id)).filter((i) => !i.usedBy && !i.revoked)
  const batch = writeBatch(db)
  openInvites.forEach((i) => batch.update(inviteRef(i.code), { revoked: true }))
  members
    .filter((m) => m.uid !== me.uid)
    .forEach((m) => batch.delete(memberRef(circle.id, m.uid)))
  if (circle.subjectId) batch.delete(personRef(circle.subjectId))
  batch.delete(circleRef(circle.id))
  batch.delete(memberRef(circle.id, me.uid))
  batch.update(userRef(me.uid), leaveCircleIds(circle.id))
  await batch.commit()
}

// ─── Exclusão de conta ──────────────────────────────────────────────────────────

/** The member doc of `uid` in a circle (null when it does not exist or is not readable). */
export async function getMemberDoc(circleId: string, uid: string): Promise<CircleMemberDoc | null> {
  return toMember(await getDoc(memberRef(circleId, uid)))
}

/** Every member of a circle, once. Readable only by an active member. */
export async function listMembersOnce(circleId: string): Promise<CircleMemberDoc[]> {
  const snap = await getDocs(collection(db, 'circles', circleId, 'members'))
  return snap.docs.map(toMember).filter((m): m is CircleMemberDoc => !!m)
}

/**
 * Delete what `uid` wrote in a circle that stays (recados do mural, e os diretos enviados ou
 * recebidos). Tarefas, medicamentos e documentos ficam: fazem parte do cuidado da pessoa assistida.
 * Must run while still a member (the rules check it), so before leaveCircle.
 */
export async function deleteMyNotes(circleId: string, uid: string): Promise<void> {
  const queries = [
    query(collection(db, 'circles', circleId, 'notes'), where('authorUid', '==', uid)),
    query(collection(db, 'circles', circleId, 'directNotes'), where('authorUid', '==', uid)),
    query(collection(db, 'circles', circleId, 'directNotes'), where('toUid', '==', uid)),
  ]
  for (const q of queries) {
    const snap = await getDocs(q)
    for (let i = 0; i < snap.docs.length; i += DELETES_PER_BATCH) {
      const batch = writeBatch(db)
      snap.docs.slice(i, i + DELETES_PER_BATCH).forEach((d) => batch.delete(d.ref))
      await batch.commit()
    }
  }
}

/** Revoke the open invites `uid` created in a circle (a manager leaving must not leave live codes behind). */
export async function revokeMyOpenInvites(circleId: string, uid: string): Promise<void> {
  const mine = (await listCircleInvites(circleId)).filter((i) => i.createdBy === uid && !i.usedBy && !i.revoked)
  if (!mine.length) return
  const batch = writeBatch(db)
  mine.forEach((i) => batch.update(inviteRef(i.code), { revoked: true }))
  await batch.commit()
}

export async function touchLastAccess(circleId: string, uid: string): Promise<void> {
  await updateDoc(memberRef(circleId, uid), { lastAccess: serverTimestamp() })
}

/**
 * The member's own phone (only the member can write it). Empty clears it — not allowed while they
 * are an emergency contact, who must stay reachable.
 */
export async function updateOwnPhone(circleId: string, member: CircleMemberDoc, input: string): Promise<void> {
  const trimmed = input.trim()
  if (!trimmed && member.permissions.includes('emergencia')) throw circleError('circle/emergency-needs-phone')
  const phone = trimmed ? normalizePhone(trimmed) : null
  if (trimmed && !phone) throw circleError('circle/invalid-phone')
  await updateDoc(memberRef(circleId, member.uid), { phone })
}
