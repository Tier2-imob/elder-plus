import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { canManage } from '@/services/circle-rules'
import * as notes from '@/services/firebase/notes'
import type { NoteDoc } from '@/services/firebase/notes'
import { seenMoment, unreadNotes, type NoteKind } from '@/services/notes'
import { useCircle } from '@/state/circle-context'

export type NoteRecipient = { uid: string; name: string }

type Reads = { circle: Date | null; direct: Date | null }

type CircleNotesValue = {
  /** Notes for the whole circle, newest first. */
  circleNotes: NoteDoc[]
  /** Notes other members sent to the viewer. */
  received: NoteDoc[]
  /** Notes the viewer sent to a single member. */
  sent: NoteDoc[]
  loading: boolean
  error: boolean
  meUid: string
  /** Active members the viewer can send a directed note to (everybody but the viewer). */
  recipients: NoteRecipient[]
  /** An inactive circle is read-only. */
  canPost: boolean
  /** A manager can delete any circle note. A directed note only goes away by its author or recipient. */
  canDeleteAnyCircle: boolean
  /** New notes (written by others since the viewer last looked) per kind, and in all. */
  unread: { circle: number; direct: number; total: number }
  /** Ids that were new when the viewer opened the mural, so the blocks can wear a "novo" mark. */
  fresh: ReadonlySet<string>
  /** The viewer is looking at this kind of note: they stop counting as new. */
  markSeen: (kind: NoteKind) => void
  /** The viewer left that kind of note: its "novo" marks go away. */
  leave: (kind: NoteKind) => void
  post: (input: { text: string; to: NoteRecipient | null }) => Promise<void>
  remove: (note: NoteDoc) => Promise<void>
}

const Ctx = createContext<CircleNotesValue | null>(null)

/**
 * The shown circle's mural, live: notes for the whole circle plus the notes sent to / by the viewer
 * alone, and what is new for them. Sits inside CircleProvider so the floating mural icon, the Família
 * section and the full-screen mural share one state. Without an active membership it is empty and idle.
 */
export function CircleNotesProvider({ children }: { children: ReactNode }) {
  const { circle, membership, members, circleInactive, circleLoading } = useCircle()
  const meUid = membership?.status === 'ativo' ? membership.uid : undefined
  const circleId = !circleLoading && circle && meUid ? circle.id : undefined
  const key = circleId && meUid ? `${circleId}/${meUid}` : undefined

  const [circleNotes, setCircleNotes] = useState<NoteDoc[]>([])
  const [received, setReceived] = useState<NoteDoc[]>([])
  const [sent, setSent] = useState<NoteDoc[]>([])
  const [reads, setReads] = useState<Reads | null>(null)
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set())
  const [loading, setLoading] = useState(key !== undefined)
  const [error, setError] = useState(false)

  // Reset during render when the circle (or the viewer) changes, as the other circle hooks do.
  const [loadedFor, setLoadedFor] = useState(key)
  if (loadedFor !== key) {
    setLoadedFor(key)
    setCircleNotes([])
    setReceived([])
    setSent([])
    setReads(null)
    setFresh(new Set())
    setError(false)
    setLoading(key !== undefined)
  }

  useEffect(() => {
    if (!circleId || !meUid) return
    const fail = (e: Error) => {
      console.warn('notes failed', e)
      setError(true)
      setLoading(false)
    }
    const stopCircle = notes.observeNotes(
      circleId,
      (next) => {
        setCircleNotes(next)
        setError(false)
        setLoading(false)
      },
      fail
    )
    const stopDirect = notes.observeDirectNotes(
      circleId,
      meUid,
      (r, s) => {
        setReceived(r)
        setSent(s)
      },
      fail
    )
    let cancelled = false
    notes
      .getNoteReads(meUid, circleId)
      .then((r) => {
        if (!cancelled) setReads(r)
      })
      .catch((e) => {
        // Without it nothing is counted as new (better than counting everything).
        console.warn('getNoteReads failed', e)
        if (!cancelled) setReads({ circle: new Date(), direct: new Date() })
      })
    return () => {
      cancelled = true
      stopCircle()
      stopDirect()
    }
  }, [circleId, meUid])

  const unread = useMemo(() => {
    if (!meUid || !reads) return { circle: 0, direct: 0, total: 0 }
    const c = unreadNotes(circleNotes, meUid, reads.circle).length
    const d = unreadNotes(received, meUid, reads.direct).length
    return { circle: c, direct: d, total: c + d }
  }, [circleNotes, received, reads, meUid])

  const markSeen = useCallback(
    (kind: NoteKind) => {
      if (!circleId || !meUid || !reads) return
      const list = kind === 'circle' ? circleNotes : received
      const fresher = unreadNotes(list, meUid, reads[kind])
      if (fresher.length === 0) return
      setFresh((prev) => new Set([...prev, ...fresher.map((n) => n.id)]))
      setReads((prev) => (prev ? { ...prev, [kind]: seenMoment(list, new Date()) } : prev))
      notes.markNotesSeen(meUid, circleId, kind).catch((e) => console.warn('markNotesSeen failed', e))
    },
    [circleId, meUid, reads, circleNotes, received]
  )

  const leave = useCallback(
    (kind: NoteKind) => {
      const list = kind === 'circle' ? circleNotes : received
      const ids = new Set(list.map((n) => n.id))
      setFresh((prev) => new Set([...prev].filter((id) => !ids.has(id))))
    },
    [circleNotes, received]
  )

  const post = useCallback(
    async ({ text, to }: { text: string; to: NoteRecipient | null }) => {
      if (!circleId || !membership) throw new Error('No circle')
      const author = { uid: membership.uid, name: membership.name }
      if (to) await notes.postDirectNote(circleId, { text, author, to })
      else await notes.postNote(circleId, { text, author })
    },
    [circleId, membership]
  )

  const remove = useCallback(
    async (note: NoteDoc) => {
      if (!circleId) throw new Error('No circle')
      if (note.toUid) await notes.deleteDirectNote(circleId, note.id)
      else await notes.deleteNote(circleId, note.id)
    },
    [circleId]
  )

  const recipients = useMemo(
    () => members.filter((m) => m.status === 'ativo' && m.uid !== meUid).map((m) => ({ uid: m.uid, name: m.name })),
    [members, meUid]
  )

  const value: CircleNotesValue = {
    circleNotes,
    received,
    sent,
    loading,
    error,
    meUid: meUid ?? '',
    recipients,
    canPost: !circleInactive,
    canDeleteAnyCircle: canManage(membership) && !circleInactive,
    unread,
    fresh,
    markSeen,
    leave,
    post,
    remove,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCircleNotes(): CircleNotesValue {
  const value = useContext(Ctx)
  if (!value) throw new Error('useCircleNotes must be used inside CircleNotesProvider')
  return value
}

/** True when there is an active circle to show a mural for. */
export function useHasMural(): boolean {
  const { circle, membership, circleLoading } = useCircle()
  return !circleLoading && !!circle && membership?.status === 'ativo'
}
