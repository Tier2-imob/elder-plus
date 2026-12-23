import { getFirestore, Timestamp, type DocumentData } from 'firebase-admin/firestore'

import type { Member } from '../core/types.ts'

const DAY_MS = 86_400_000

/**
 * Reserva um aviso: grava `notificationLog/{key}` só se ainda não existir. Quem não conseguir reservar
 * não envia. Isso evita aviso em dobro quando o Firestore entrega o mesmo evento duas vezes e quando a
 * função agendada passa mais de uma vez pelo mesmo horário. Os registros expiram em 7 dias (ver `expireAt`;
 * a política de TTL do Firestore pode apagá-los sozinha).
 */
export async function claim(key: string): Promise<boolean> {
  const now = Date.now()
  try {
    await getFirestore()
      .doc(`notificationLog/${key}`)
      .create({ at: Timestamp.fromMillis(now), expireAt: Timestamp.fromMillis(now + 7 * DAY_MS) })
    return true
  } catch (e) {
    if ((e as { code?: number }).code === 6) return false // ALREADY_EXISTS
    throw e
  }
}

export function toMember(uid: string, data: DocumentData): Member {
  return {
    uid,
    name: typeof data.name === 'string' ? data.name : undefined,
    role: typeof data.role === 'string' ? data.role : undefined,
    permissions: Array.isArray(data.permissions) ? data.permissions.filter((p: unknown) => typeof p === 'string') : [],
    status: typeof data.status === 'string' ? data.status : '',
  }
}

export async function loadMembers(circleId: string): Promise<Member[]> {
  const snap = await getFirestore().collection(`circles/${circleId}/members`).get()
  return snap.docs.map((d) => toMember(d.id, d.data()))
}

/** O círculo existe e está ativo (círculo inativo é somente leitura: sem lembretes). */
export async function circleIsActive(circleId: string): Promise<boolean> {
  const snap = await getFirestore().doc(`circles/${circleId}`).get()
  return snap.exists && (snap.get('status') ?? 'ativo') === 'ativo'
}
