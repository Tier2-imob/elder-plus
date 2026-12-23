import type { Member, Note, Outgoing } from './types.ts'

export const isActive = (m: Member) => m.status === 'ativo'

/** Membro ativo com a permissão (as mesmas regras do firestore.rules: `can`). */
export const can = (m: Member, permission: string) => isActive(m) && m.permissions.includes(permission)

export const activeMembers = (members: Member[]) => members.filter(isActive)

export const withPermission = (members: Member[], permission: string) => members.filter((m) => can(m, permission))

/** Quem gerencia o círculo (convida, aprova e remove membros). */
export const managersOf = (members: Member[]) => withPermission(members, 'gerenciar-membros')

export const excluding = (members: Member[], ...uids: (string | undefined | null)[]) =>
  members.filter((m) => !uids.includes(m.uid))

/** A mesma notificação para cada membro da lista (sem repetir ninguém). */
export function toEach(members: Member[], note: Note): Outgoing[] {
  const seen = new Set<string>()
  const out: Outgoing[] = []
  for (const m of members) {
    if (seen.has(m.uid)) continue
    seen.add(m.uid)
    out.push({ uid: m.uid, note })
  }
  return out
}

/** Texto curto para a notificação. */
export function clip(text: unknown, max = 110): string {
  const s = typeof text === 'string' ? text.trim().replace(/\s+/g, ' ') : ''
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`
}

/** Junta listas de notificações e tira a repetição de destinatário com o mesmo texto. */
export function merge(...lists: Outgoing[][]): Outgoing[] {
  const seen = new Set<string>()
  const out: Outgoing[] = []
  for (const item of lists.flat()) {
    const key = `${item.uid}|${item.note.category}|${item.note.neutral.body}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}
