import type { CircleMemberDoc } from './firebase/types'

// Exclusão de conta: o que acontece com cada círculo da pessoa. Lógica pura (testada em
// tests/unit/account-deletion.test.mjs); a execução fica em firebase/account-deletion.ts.
//
//   dissolve  → o círculo é encerrado para todos (tarefas, saúde, prontuário, recados). É o caso da
//               pessoa assistida (titular com conta), e de quem é a única pessoa ativa de um círculo sem
//               titular com conta.
//   leave     → a pessoa só sai do círculo, que continua para os outros. Os recados dela são apagados;
//               tarefas, medicamentos e documentos ficam (são o cuidado da pessoa assistida).
//   blocked   → é a única gerente de um círculo que continua com outras pessoas: precisa passar a gestão
//               antes de excluir a conta (não destruímos dados de quem fica).

export type CircleAction = 'dissolve' | 'leave' | 'blocked'

const manages = (member: CircleMemberDoc) => member.status === 'ativo' && member.permissions.includes('gerenciar-membros')

/**
 * `me`: o doc de membro de quem exclui a conta; `members`: todos os membros (só é legível para membro
 * ativo; um membro pendente passa lista vazia); `subjectUid`: a conta da pessoa assistida (null =
 * titular nominal, sem conta).
 */
export function planCircleAction(input: {
  me: CircleMemberDoc
  members: CircleMemberDoc[]
  subjectUid: string | null
}): CircleAction {
  const { me, members, subjectUid } = input
  if (me.status !== 'ativo') return 'leave'
  if (me.role === 'titular') return 'dissolve'
  const othersActive = members.filter((m) => m.uid !== me.uid && m.status === 'ativo')
  if (othersActive.length === 0 && subjectUid === null && manages(me)) return 'dissolve'
  if (manages(me) && !othersActive.some(manages)) return 'blocked'
  return 'leave'
}

export type PlanItem = { circleId: string; name: string; action: CircleAction | 'stale' }

export type PlanSummary = {
  dissolve: string[]
  leave: string[]
  blocked: string[]
  /** Há pelo menos um círculo que impede a exclusão. */
  isBlocked: boolean
}

export function summarizePlan(items: PlanItem[]): PlanSummary {
  const names = (action: PlanItem['action']) => items.filter((i) => i.action === action).map((i) => i.name)
  const blocked = names('blocked')
  return { dissolve: names('dissolve'), leave: names('leave'), blocked, isBlocked: blocked.length > 0 }
}

/** A frase que a pessoa digita para confirmar (sem diferenciar maiúsculas nem espaços nas pontas). */
export const DELETE_CONFIRM_WORD = 'EXCLUIR'
export const isDeleteConfirmed = (typed: string) => typed.trim().toUpperCase() === DELETE_CONFIRM_WORD
