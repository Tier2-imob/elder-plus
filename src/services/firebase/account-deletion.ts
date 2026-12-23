import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin'
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
} from 'firebase/auth'
import { collection, deleteDoc, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore'

import { canManage } from '@/services/circle-rules'
import { planCircleAction, type PlanItem } from '@/services/account-deletion'

import {
  clearStaleCircle,
  deleteMyNotes,
  dissolveCircle,
  getCircle,
  getMemberDoc,
  leaveCircle,
  listMembersOnce,
  revokeMyOpenInvites,
} from './circles'
import { auth, db } from './config'
import type { CircleDoc, CircleMemberDoc } from './types'
import { circleIdsOf } from './users'

// Exclusão da conta (exigência da Play Store e da LGPD). Ordem, pensada para nunca deixar a pessoa
// pela metade:
//   1. confirma quem é (reautenticação): sem isso o Firebase recusa apagar a conta no fim;
//   2. recalcula o plano com os dados de agora (o que a pessoa viu pode ter mudado) e para se algo bloqueia;
//   3. cada círculo: encerra (titular) ou sai, apagando antes os recados dela;
//   4. apaga os dados da própria conta (contatos de emergência, categorias, marcadores) e o perfil;
//   5. por último apaga o usuário da autenticação: depois dele não há mais permissão para apagar nada.
// Se algo falha no meio, dá para tentar de novo: cada passo parte do estado real.

export type AuthMethod = 'password' | 'google'

/** Como a pessoa entrou (define como confirma a identidade); null se for algum outro provedor. */
export function authMethod(): AuthMethod | null {
  const providers = auth.currentUser?.providerData.map((p) => p.providerId) ?? []
  if (providers.includes('password')) return 'password'
  if (providers.includes('google.com')) return 'google'
  return null
}

function appError(code: string): Error & { code: string } {
  return Object.assign(new Error(code), { code })
}

/** Confirma a identidade com a senha ou com a conta Google: obrigatório antes de excluir. */
export async function reauthenticate(input: { method: AuthMethod; password?: string }): Promise<void> {
  const user = auth.currentUser
  if (!user) throw appError('app/account-not-signed-in')

  if (input.method === 'password') {
    if (!user.email || !input.password) throw appError('auth/missing-password')
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, input.password))
    return
  }

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
    const response = await GoogleSignin.signIn()
    if (!isSuccessResponse(response)) throw appError('app/google-cancelled')
    if (!response.data.idToken) throw appError('app/google-signin-failed')
    await reauthenticateWithCredential(user, GoogleAuthProvider.credential(response.data.idToken))
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) throw appError('app/google-cancelled')
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw appError('app/google-play-services-unavailable')
      throw appError('app/google-signin-failed')
    }
    throw error
  }
}

export type PlanEntry = PlanItem & {
  circle?: CircleDoc
  me?: CircleMemberDoc
  members?: CircleMemberDoc[]
}

/** O que acontece em cada círculo da conta, com os dados de agora. */
export async function loadDeletionPlan(uid: string): Promise<PlanEntry[]> {
  const profile = await getDoc(doc(db, 'users', uid))
  const entries: PlanEntry[] = []
  for (const circleId of circleIdsOf(profile.data())) {
    let circle: CircleDoc | null = null
    let me: CircleMemberDoc | null = null
    try {
      circle = await getCircle(circleId)
      me = await getMemberDoc(circleId, uid)
    } catch (error) {
      // Círculo que já não existe (ou onde a pessoa já não é membro): só sobra o ponteiro no perfil.
      if (!(error && typeof error === 'object' && (error as { code?: string }).code === 'permission-denied')) throw error
    }
    if (!circle || !me) {
      entries.push({ circleId, name: circle?.subject.name ?? 'Círculo', action: 'stale' })
      continue
    }
    // Só membro ativo lê a lista de membros; para quem está pendente ela é desnecessária.
    const members = me.status === 'ativo' ? await listMembersOnce(circleId) : []
    entries.push({
      circleId,
      name: circle.subject.name,
      action: planCircleAction({ me, members, subjectUid: circle.subject.uid }),
      circle,
      me,
      members,
    })
  }
  return entries
}

const OWN_COLLECTIONS = ['emergencyContacts', 'taskCategories', 'noteReads', 'tasks', 'medications', 'medicationDoses', 'devices', 'settings'] as const
const DELETES_PER_BATCH = 400

async function deleteOwnCollections(uid: string): Promise<void> {
  for (const name of OWN_COLLECTIONS) {
    const snap = await getDocs(collection(db, 'users', uid, name))
    for (let i = 0; i < snap.docs.length; i += DELETES_PER_BATCH) {
      const batch = writeBatch(db)
      snap.docs.slice(i, i + DELETES_PER_BATCH).forEach((d) => batch.delete(d.ref))
      await batch.commit()
    }
  }
}

/**
 * Apaga a conta e os dados dela. Chame `reauthenticate` antes. Lança 'app/account-blocked' se algum
 * círculo exige passar a gestão antes (nada é apagado nesse caso).
 */
export async function deleteAccount(onStep?: (message: string) => void): Promise<void> {
  const user = auth.currentUser
  if (!user) throw appError('app/account-not-signed-in')
  const uid = user.uid

  onStep?.('Conferindo seus círculos…')
  const entries = await loadDeletionPlan(uid)
  if (entries.some((e) => e.action === 'blocked')) throw appError('app/account-blocked')

  for (const entry of entries) {
    if (entry.action === 'stale') {
      await clearStaleCircle(uid, entry.circleId)
    } else if (entry.action === 'dissolve' && entry.circle && entry.me && entry.members) {
      onStep?.(`Encerrando o círculo de ${entry.name}…`)
      await dissolveCircle(entry.circle, entry.me, entry.members)
    } else if (entry.action === 'leave' && entry.circle && entry.me) {
      onStep?.(`Saindo do círculo de ${entry.name}…`)
      if (entry.me.status === 'ativo') {
        // Antes de sair: só membro ativo apaga recados e revoga convites.
        await deleteMyNotes(entry.circleId, uid)
        if (canManage(entry.me)) await revokeMyOpenInvites(entry.circleId, uid)
      }
      await leaveCircle(entry.circle, entry.me)
    }
  }

  onStep?.('Apagando seus dados…')
  await deleteOwnCollections(uid)
  await deleteDoc(doc(db, 'users', uid))

  onStep?.('Encerrando a conta…')
  await deleteUser(user)
  await GoogleSignin.signOut().catch(() => {})
}
