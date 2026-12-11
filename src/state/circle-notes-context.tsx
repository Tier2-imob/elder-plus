import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'

import { NotesHub, unreadOf, type ChatState, type Recipient } from '@/services/notes-hub'
import type { NoteDoc } from '@/services/firebase/notes'
import { latestOf, type NoteKind } from '@/services/notes'
import { useAccount } from '@/state/account-context'
import { useCircle } from '@/state/circle-context'

/** Uma conversa da lista: o círculo, o que se sabe dos recados dele e o que há de novo. */
export type ChatInfo = ChatState & {
  name: string
  /** Círculo inativo: só leitura. */
  inactive: boolean
  unread: { circle: number; direct: number; total: number }
  /** O recado mais recente (do círculo ou pessoal), para a prévia na lista. */
  latest: NoteDoc | null
}

type NotesValue = {
  chats: ChatInfo[]
  unreadTotal: number
  markSeen: (circleId: string, kind: NoteKind) => void
  leave: (circleId: string, kind: NoteKind) => void
  post: (circleId: string, input: { text: string; to: Recipient | null }) => Promise<void>
  remove: (circleId: string, note: NoteDoc) => Promise<void>
}

const Ctx = createContext<NotesValue | null>(null)

/**
 * Os recados de todos os círculos do usuário, ao vivo: a lista de conversas, o contador de novos e as
 * ações (enviar, apagar, marcar como lido). Fica dentro do CircleProvider, que conhece os círculos.
 */
export function CircleNotesProvider({ children }: { children: ReactNode }) {
  const { circles } = useCircle()
  const { account } = useAccount()
  const uid = account?.uid
  const [hub] = useState(() => new NotesHub())
  const snapshot = useSyncExternalStore(hub.subscribe, hub.getSnapshot)

  const idsKey = circles.map((c) => c.id).join(',')
  useEffect(() => {
    hub.sync(uid, idsKey ? idsKey.split(',') : [])
  }, [hub, uid, idsKey])
  useEffect(() => () => hub.stop(), [hub])

  const value = useMemo<NotesValue>(() => {
    const chats: ChatInfo[] = circles.map((circle) => {
      const state = snapshot.chats[circle.id]
      const base = state ?? ({ circleId: circle.id, status: 'loading', me: null, manager: false, recipients: [], circleNotes: [], received: [], sent: [], reads: null, fresh: { circle: new Set(), direct: new Set() } } as ChatState)
      return {
        ...base,
        name: circle.name,
        inactive: circle.inactive,
        unread: unreadOf(base),
        latest: latestOf(base.circleNotes, base.received, base.sent),
      }
    })
    // As conversas com recado mais recente primeiro; as sem recado ficam na ordem dos círculos.
    chats.sort((a, b) => (b.latest?.createdAt?.getTime() ?? (b.latest ? Infinity : -1)) - (a.latest?.createdAt?.getTime() ?? (a.latest ? Infinity : -1)))
    return {
      chats,
      unreadTotal: chats.reduce((sum, c) => sum + c.unread.total, 0),
      markSeen: (circleId, kind) => hub.markSeen(circleId, kind),
      leave: (circleId, kind) => hub.leave(circleId, kind),
      post: (circleId, input) => hub.post(circleId, input),
      remove: (circleId, note) => hub.remove(circleId, note),
    }
  }, [circles, snapshot, hub])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useNotes(): NotesValue {
  const value = useContext(Ctx)
  if (!value) throw new Error('useNotes must be used inside CircleNotesProvider')
  return value
}

/** A aba Mural só existe para quem tem algum círculo. */
export function useHasMural(): boolean {
  const { circles } = useCircle()
  return circles.length > 0
}
