/**
 * Quem recebe cada notificação por EVENTO (algo foi criado, mudou ou saiu do banco). Tudo aqui é puro:
 * recebe os dados e a lista de membros e devolve `Outgoing[]`. O envio de verdade fica em runtime/.
 *
 * Regras gerais:
 *  - quem fez a ação não é avisado dela (usa `lastActionBy`, `createdBy`, `authorUid`...);
 *  - só recebe quem pode ver aquilo (as mesmas permissões do firestore.rules);
 *  - o texto padrão é neutro (a tela bloqueada não mostra nomes nem dados de saúde).
 */
import { unitsPerDay, type PosologyMed } from '../../../src/services/posology.ts'
import { clip, excluding, managersOf, merge, toEach, withPermission, activeMembers } from './members.ts'
import type { Member, Note, Outgoing } from './types.ts'

const text = (title: string, body: string) => ({ title, body })
const APP = 'Elder+'

// ─── Mural ─────────────────────────────────────────────────────────────────────

export function planNote(note: { authorUid?: string; authorName?: string; text?: string }, circleId: string, members: Member[]): Outgoing[] {
  const n: Note = {
    category: 'mural',
    urgent: false,
    route: '/mural',
    tag: `mural-${circleId}`,
    neutral: text(APP, 'Novo recado no mural'),
    detailed: text(`${note.authorName || 'Alguém'} no mural`, clip(note.text)),
  }
  return toEach(excluding(activeMembers(members), note.authorUid), n)
}

export function planDirectNote(note: { authorName?: string; toUid?: string; text?: string }, circleId: string, members: Member[]): Outgoing[] {
  const to = activeMembers(members).filter((m) => m.uid === note.toUid)
  const n: Note = {
    category: 'mural',
    urgent: false,
    route: '/mural',
    tag: `direto-${circleId}`,
    neutral: text(APP, 'Você recebeu um recado'),
    detailed: text(`${note.authorName || 'Alguém'} enviou um recado para você`, clip(note.text)),
  }
  return toEach(to, n)
}

// ─── Tarefas ───────────────────────────────────────────────────────────────────

export type TaskData = {
  title?: string
  time?: string
  done?: boolean
  assigneeId?: string
  createdBy?: { uid?: string; name?: string }
  awaitingBy?: { uid?: string; name?: string } | null
  lastActionBy?: string
}

const assignedNote = (task: TaskData): Note => ({
  category: 'tarefas',
  urgent: false,
  route: '/care',
  neutral: text(APP, 'Você recebeu uma tarefa'),
  detailed: text('Nova tarefa para você', `${clip(task.title, 80)}${task.time ? ` · ${task.time}` : ''}`),
})

/** Tarefa criada já com responsável: só ele é avisado (e não, se foi ele mesmo quem criou). */
export function planTaskCreated(task: TaskData, members: Member[]): Outgoing[] {
  if (!task.assigneeId || task.assigneeId === task.createdBy?.uid) return []
  const to = withPermission(members, 'ver-rotina').filter((m) => m.uid === task.assigneeId)
  return toEach(to, assignedNote(task))
}

export function planTaskUpdated(before: TaskData, after: TaskData, members: Member[]): Outgoing[] {
  const actor = after.lastActionBy
  const out: Outgoing[][] = []

  // Novo responsável.
  if (after.assigneeId && after.assigneeId !== before.assigneeId && after.assigneeId !== actor) {
    out.push(toEach(withPermission(members, 'ver-rotina').filter((m) => m.uid === after.assigneeId), assignedNote(after)))
  }

  // Concluída: os gerentes sabem (menos quem concluiu).
  if (!before.done && after.done) {
    const n: Note = {
      category: 'tarefas',
      urgent: false,
      route: '/care',
      neutral: text(APP, 'Uma tarefa foi concluída'),
      detailed: text('Tarefa concluída', clip(after.title, 100)),
    }
    out.push(toEach(excluding(managersOf(members), actor), n))
  }

  // Alguém avisou que fez: os gerentes precisam confirmar.
  if (!before.awaitingBy && after.awaitingBy && !after.done) {
    const n: Note = {
      category: 'tarefas',
      urgent: false,
      route: '/care',
      neutral: text(APP, 'Uma tarefa aguarda a sua confirmação'),
      detailed: text('Aguardando confirmação', `${after.awaitingBy.name || 'Alguém'} avisou que fez: ${clip(after.title, 80)}`),
    }
    out.push(toEach(excluding(managersOf(members), after.awaitingBy.uid), n))
  }

  // O aviso foi devolvido: quem avisou fica sabendo (a não ser que ele mesmo tenha desfeito).
  if (before.awaitingBy && !after.awaitingBy && !after.done && before.awaitingBy.uid && before.awaitingBy.uid !== actor) {
    const n: Note = {
      category: 'tarefas',
      urgent: false,
      route: '/care',
      neutral: text(APP, 'Uma tarefa voltou para você'),
      detailed: text('Tarefa devolvida', clip(after.title, 100)),
    }
    out.push(toEach(activeMembers(members).filter((m) => m.uid === before.awaitingBy?.uid), n))
  }

  return merge(...out)
}

// ─── Medicamentos ──────────────────────────────────────────────────────────────

export type MedData = PosologyMed & {
  name?: string
  dose?: string
  stock?: number
  stockUnit?: string
  lastActionBy?: string
}

/** Quantos dias o estoque dura; "estoque baixo" é 3 dias ou menos. */
export const LOW_STOCK_DAYS = 3

export function stockDays(med: MedData): number | null {
  const perDay = unitsPerDay({ times: med.times ?? [], amounts: med.amounts, schedule: med.schedule })
  if (!perDay || typeof med.stock !== 'number') return null
  return med.stock / perDay
}

/** O estoque ACABOU de cruzar para 3 dias ou menos (avisa uma vez, não a cada dose). */
export function planStockLow(before: MedData, after: MedData, members: Member[]): Outgoing[] {
  const was = stockDays(before)
  const now = stockDays(after)
  if (was === null || now === null) return []
  if (!(was > LOW_STOCK_DAYS && now <= LOW_STOCK_DAYS)) return []
  const n: Note = {
    category: 'medicamentos',
    urgent: false,
    route: '/care',
    neutral: text(APP, 'Um medicamento está acabando'),
    detailed: text('Medicamento acabando', `${clip(after.name, 60)}: restam ${after.stock ?? 0} ${after.stockUnit ?? ''}`.trim()),
  }
  return toEach(withPermission(members, 'editar-saude'), n)
}

const medFieldsKey = (m: MedData) =>
  JSON.stringify([m.name, m.dose, [...(m.times ?? [])].sort(), m.amounts ?? null, m.schedule ?? null])

/** Medicamento novo ou com dados alterados (mexer só no estoque não conta). */
export function planMedicationChange(before: MedData | null, after: MedData, members: Member[]): Outgoing[] {
  if (before && medFieldsKey(before) === medFieldsKey(after)) return []
  const n: Note = {
    category: 'medicamentos',
    urgent: false,
    route: '/care',
    neutral: text(APP, 'Os medicamentos do círculo foram atualizados'),
    detailed: text(before ? 'Medicamento alterado' : 'Medicamento cadastrado', clip(after.name, 80)),
  }
  return toEach(excluding(withPermission(members, 'ver-saude'), after.lastActionBy), n)
}

// ─── Família e círculo ─────────────────────────────────────────────────────────

export type MemberData = { name?: string; status?: string; permissions?: string[]; role?: string; invitedBy?: string | null }

const familyNote = (neutral: string, detailedTitle: string, detailedBody: string): Note => ({
  category: 'familia',
  urgent: false,
  route: '/care',
  neutral: text(APP, neutral),
  detailed: text(detailedTitle, detailedBody),
})

/** Alguém entrou por convite e espera aprovação. */
export function planMemberCreated(member: MemberData & { uid: string }, members: Member[]): Outgoing[] {
  if (member.status !== 'pendente') return []
  const managers = managersOf(members)
  const who = member.name || 'Alguém'
  const pending = familyNote('Há um pedido de entrada aguardando aprovação', 'Pedido de entrada', `${who} quer entrar no círculo`)
  const accepted = familyNote('Seu convite foi aceito', 'Convite aceito', `${who} aceitou seu convite e aguarda aprovação`)
  const inviter = managers.filter((m) => m.uid === member.invitedBy)
  const others = excluding(managers, member.invitedBy)
  return merge(toEach(inviter, accepted), toEach(others, pending))
}

/** Aprovado, ou mudança de permissões/papel: avisa o próprio membro. */
export function planMemberUpdated(before: MemberData, after: MemberData & { uid: string }): Outgoing[] {
  const me = [{ uid: after.uid, permissions: after.permissions ?? [], status: after.status ?? '' }]
  if (before.status === 'pendente' && after.status === 'ativo') {
    return toEach(me, familyNote('Sua entrada no círculo foi aprovada', 'Entrada aprovada', 'Você já faz parte do círculo'))
  }
  if (after.status !== 'ativo') return []
  const had = new Set(before.permissions ?? [])
  const has = new Set(after.permissions ?? [])
  const same = had.size === has.size && [...has].every((p) => had.has(p))
  if (same && before.role === after.role) return []
  if (!had.has('gerenciar-membros') && has.has('gerenciar-membros')) {
    return toEach(me, familyNote('Você agora gerencia o círculo', 'Você é gerente', 'Você pode convidar e aprovar membros'))
  }
  return toEach(me, familyNote('Suas permissões no círculo mudaram', 'Permissões alteradas', 'Veja o que você pode fazer em Cuidados'))
}

/**
 * Um membro saiu do banco. `stale` = o perfil dele ainda lista o círculo (quem sai sozinho já o tirou
 * na mesma gravação; quem foi removido por um gerente, ou o círculo encerrado, não). Assim se distingue
 * "saí" de "me removeram".
 */
export function planMemberDeleted(before: MemberData & { uid: string }, ctx: { circleExists: boolean; stale: boolean }): Outgoing[] {
  if (!ctx.stale) return []
  const me = [{ uid: before.uid, permissions: [], status: 'ativo' }]
  if (!ctx.circleExists) {
    return toEach(me, familyNote('Um círculo foi encerrado', 'Círculo encerrado', 'O círculo de cuidado foi encerrado'))
  }
  if (before.status === 'pendente') {
    return toEach(me, familyNote('Seu pedido de entrada não foi aprovado', 'Pedido não aprovado', 'Seu pedido de entrada no círculo não foi aprovado'))
  }
  return toEach(me, familyNote('Você foi removido de um círculo', 'Removido do círculo', 'Você não faz mais parte do círculo'))
}

// ─── Emergência ────────────────────────────────────────────────────────────────

/** O botão de emergência foi acionado: todo o círculo sabe, menos quem acionou. Urgente. */
export function planEmergency(event: { by?: string; byName?: string }, members: Member[]): Outgoing[] {
  const n: Note = {
    category: 'emergencia',
    urgent: true,
    route: '/explore',
    neutral: text(`${APP} · Emergência`, 'Alguém do círculo acionou o botão de emergência'),
    detailed: text('Emergência', `${event.byName || 'Alguém do círculo'} acionou o botão de emergência`),
  }
  return toEach(excluding(activeMembers(members), event.by), n)
}

/** Os contatos de emergência de alguém mudaram: o círculo é avisado. */
export function planContactsChanged(user: { uid: string; name?: string }, members: Member[]): Outgoing[] {
  const n: Note = {
    category: 'emergencia',
    urgent: false,
    route: '/explore',
    neutral: text(APP, 'Um contato de emergência foi alterado'),
    detailed: text('Contato de emergência alterado', `${user.name || 'Alguém'} alterou seus contatos de emergência`),
  }
  return toEach(excluding(activeMembers(members), user.uid), n)
}

// ─── Conta ─────────────────────────────────────────────────────────────────────

export function planIncompleteAccount(uid: string): Outgoing[] {
  const n: Note = {
    category: 'conta',
    urgent: false,
    route: '/account-emergency',
    neutral: text(APP, 'Cadastre um contato de emergência'),
    detailed: text(APP, 'Cadastre um contato de emergência para o botão de emergência funcionar'),
  }
  return [{ uid, note: n }]
}

