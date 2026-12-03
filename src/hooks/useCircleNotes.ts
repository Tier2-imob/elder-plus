import { useCallback, useEffect, useState } from 'react'

import * as notes from '@/services/firebase/notes'
import type { NoteDoc } from '@/services/firebase/notes'

/**
 * The circle's mural, live. `circleId` is undefined while the circle is not ready or the viewer is not
 * an active member (the rules deny the read otherwise). `post` and `remove` throw on failure so the
 * board can show the error.
 */
export function useCircleNotes(circleId: string | undefined, me: { uid: string; name: string } | null) {
  const [list, setList] = useState<NoteDoc[]>([])
  const [loading, setLoading] = useState(circleId !== undefined)
  const [error, setError] = useState(false)

  // Reset during render when the circle changes (same pattern as the other circle hooks).
  const [loadedFor, setLoadedFor] = useState(circleId)
  if (loadedFor !== circleId) {
    setLoadedFor(circleId)
    setList([])
    setError(false)
    setLoading(circleId !== undefined)
  }

  useEffect(() => {
    if (!circleId) return
    return notes.observeNotes(
      circleId,
      (next) => {
        setList(next)
        setError(false)
        setLoading(false)
      },
      (e) => {
        console.warn('observeNotes failed', e)
        setError(true)
        setLoading(false)
      }
    )
  }, [circleId])

  const post = useCallback(
    async (text: string): Promise<void> => {
      if (!circleId || !me) throw new Error('No circle')
      await notes.postNote(circleId, { text, author: me })
    },
    [circleId, me]
  )

  const remove = useCallback(
    async (noteId: string): Promise<void> => {
      if (!circleId) throw new Error('No circle')
      await notes.deleteNote(circleId, noteId)
    },
    [circleId]
  )

  return { notes: list, loading, error, post, remove }
}
