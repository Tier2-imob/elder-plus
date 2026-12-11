import { canManage } from '@/services/circle-rules'
import * as circlesService from '@/services/firebase/circles'
import * as notes from '@/services/firebase/notes'
import type { NoteDoc } from '@/services/firebase/notes'
import { seenMoment, unreadNotes, type NoteKind } from '@/services/notes'

export type Recipient = { uid: string; name: string }
type Reads = { circle: Date | null; direct: Date | null }

/** O que se sabe dos recados de UM círculo (ao vivo). */
export type ChatState = {
  circleId: string
  /** loading: ainda lendo · ready: membro ativo, recados lidos · pending: entrada ainda não aprovada · error: sem conexão. */
  status: 'loading' | 'ready' | 'pending' | 'error'
  me: Recipient | null
  /** Quem gerencia o círculo pode apagar qualquer recado do círculo. */
  manager: boolean
  /** Membros ativos, menos o próprio usuário: para quem se pode mandar um recado pessoal. */
  recipients: Recipient[]
  circleNotes: NoteDoc[]
  received: NoteDoc[]
  sent: NoteDoc[]
  reads: Reads | null
  /** Ids dos recados que eram novos quando a conversa foi aberta (ganham a divisória "Novos recados"). */
  fresh: { circle: ReadonlySet<string>; direct: ReadonlySet<string> }
}

export type HubSnapshot = { chats: Readonly<Record<string, ChatState>> }

const EMPTY: ReadonlySet<string> = new Set()

const blank = (circleId: string): ChatState => ({
  circleId,
  status: 'loading',
  me: null,
  manager: false,
  recipients: [],
  circleNotes: [],
  received: [],
  sent: [],
  reads: null,
  fresh: { circle: EMPTY, direct: EMPTY },
})

/** Quantos recados novos há em cada tipo (e no total), para um círculo. */
export function unreadOf(chat: ChatState): { circle: number; direct: number; total: number } {
  if (!chat.me || !chat.reads) return { circle: 0, direct: 0, total: 0 }
  const circle = unreadNotes(chat.circleNotes, chat.me.uid, chat.reads.circle).length
  const direct = unreadNotes(chat.received, chat.me.uid, chat.reads.direct).length
  return { circle, direct, total: circle + direct }
}

type Live = { stopMember: () => void; stopRest?: () => void; active: boolean }

/**
 * Acompanha os recados de TODOS os círculos do usuário ao mesmo tempo (lista de conversas, contador
 * de novos). Não é React: guarda os ouvintes do Firestore e entrega um retrato imutável para o
 * `useSyncExternalStore`. Um círculo onde o usuário ainda não é membro ativo não lê nada (as regras
 * não deixam) e aparece como "pending".
 */
export class NotesHub {
  private snapshot: HubSnapshot = { chats: {} }
  private listeners = new Set<() => void>()
  private live = new Map<string, Live>()
  private uid: string | undefined

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.snapshot

  private update(circleId: string, patch: Partial<ChatState>) {
    const current = this.snapshot.chats[circleId] ?? blank(circleId)
    this.snapshot = { chats: { ...this.snapshot.chats, [circleId]: { ...current, ...patch } } }
    this.listeners.forEach((l) => l())
  }

  /** Ajusta os ouvintes ao usuário e aos círculos dele: começa os novos e para os que saíram. */
  sync(uid: string | undefined, circleIds: string[]) {
    if (uid !== this.uid) this.stop()
    this.uid = uid
    if (!uid) return
    const wanted = new Set(circleIds)
    for (const id of [...this.live.keys()]) {
      if (!wanted.has(id)) this.stopCircle(id)
    }
    for (const id of wanted) {
      if (!this.live.has(id)) this.startCircle(uid, id)
    }
  }

  /** Para tudo e esquece o que sabia. */
  stop() {
    for (const id of [...this.live.keys()]) this.stopCircle(id)
    this.uid = undefined
    this.snapshot = { chats: {} }
    this.listeners.forEach((l) => l())
  }

  private stopCircle(id: string) {
    const live = this.live.get(id)
    live?.stopRest?.()
    live?.stopMember()
    this.live.delete(id)
    const rest = { ...this.snapshot.chats }
    delete rest[id]
    this.snapshot = { chats: rest }
    this.listeners.forEach((l) => l())
  }

  private startCircle(uid: string, circleId: string) {
    this.update(circleId, blank(circleId))
    const live: Live = { stopMember: () => {}, active: false }
    this.live.set(circleId, live)

    live.stopMember = circlesService.observeOwnMember(
      circleId,
      uid,
      (member) => {
        if (member && member.status === 'ativo') {
          this.update(circleId, { me: { uid, name: member.name }, manager: canManage(member) })
          if (!live.active) {
            live.active = true
            live.stopRest = this.watchRest(uid, circleId)
          }
        } else {
          live.stopRest?.()
          live.stopRest = undefined
          live.active = false
          this.update(circleId, { ...blank(circleId), status: member ? 'pending' : 'loading' })
        }
      },
      (e) => {
        console.warn('notes: own member failed', circleId, e)
        this.update(circleId, { status: 'error' })
      }
    )
  }

  /** Só para membro ativo: os recados do círculo, os pessoais, os outros membros e o que já foi lido. */
  private watchRest(uid: string, circleId: string): () => void {
    const fail = (e: Error) => {
      console.warn('notes failed', circleId, e)
      this.update(circleId, { status: 'error' })
    }
    const stopCircle = notes.observeNotes(
      circleId,
      (list) => this.update(circleId, { circleNotes: list, status: 'ready' }),
      fail
    )
    const stopDirect = notes.observeDirectNotes(
      circleId,
      uid,
      (received, sent) => this.update(circleId, { received, sent }),
      fail
    )
    const stopMembers = circlesService.observeMembers(
      circleId,
      (members) =>
        this.update(circleId, {
          recipients: members.filter((m) => m.status === 'ativo' && m.uid !== uid).map((m) => ({ uid: m.uid, name: m.name })),
        }),
      (e) => console.warn('notes: members failed', circleId, e)
    )
    let cancelled = false
    notes
      .getNoteReads(uid, circleId)
      .then((reads) => {
        if (!cancelled) this.update(circleId, { reads })
      })
      .catch((e) => {
        // Sem isto nada conta como novo (melhor do que contar tudo).
        console.warn('getNoteReads failed', e)
        if (!cancelled) this.update(circleId, { reads: { circle: new Date(), direct: new Date() } })
      })
    return () => {
      cancelled = true
      stopCircle()
      stopDirect()
      stopMembers()
    }
  }

  /** O usuário está olhando esse tipo de recado: eles deixam de contar como novos. */
  markSeen(circleId: string, kind: NoteKind) {
    const chat = this.snapshot.chats[circleId]
    if (!chat?.me || !chat.reads) return
    const list = kind === 'circle' ? chat.circleNotes : chat.received
    const fresher = unreadNotes(list, chat.me.uid, chat.reads[kind])
    if (fresher.length === 0) return
    this.update(circleId, {
      fresh: { ...chat.fresh, [kind]: new Set([...chat.fresh[kind], ...fresher.map((n) => n.id)]) },
      reads: { ...chat.reads, [kind]: seenMoment(list, new Date()) },
    })
    notes.markNotesSeen(chat.me.uid, circleId, kind).catch((e) => console.warn('markNotesSeen failed', e))
  }

  /** O usuário saiu dessa conversa: a divisória "Novos recados" some. */
  leave(circleId: string, kind: NoteKind) {
    const chat = this.snapshot.chats[circleId]
    if (!chat || chat.fresh[kind].size === 0) return
    this.update(circleId, { fresh: { ...chat.fresh, [kind]: EMPTY } })
  }

  async post(circleId: string, input: { text: string; to: Recipient | null }) {
    const me = this.snapshot.chats[circleId]?.me
    if (!me) throw new Error('No circle')
    if (input.to) await notes.postDirectNote(circleId, { text: input.text, author: me, to: input.to })
    else await notes.postNote(circleId, { text: input.text, author: me })
  }

  async remove(circleId: string, note: NoteDoc) {
    if (note.toUid) await notes.deleteDirectNote(circleId, note.id)
    else await notes.deleteNote(circleId, note.id)
  }
}
