import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore'

import { db } from './config'

/** circles/{circleId}/notes/{noteId}: a message on the circle's mural (+ its id). */
export type NoteDoc = {
  id: string
  text: string
  authorUid: string
  authorName: string
  /** Null for a moment, while the server stamps a note just written on this device. */
  createdAt: Date | null
}

/** How many of the latest notes the mural shows. */
export const NOTES_SHOWN = 50

/** Live list of the circle's notes, newest first. */
export function observeNotes(
  circleId: string,
  onNext: (notes: NoteDoc[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'circles', circleId, 'notes'), orderBy('createdAt', 'desc'), limit(NOTES_SHOWN)),
    (snap) =>
      onNext(
        snap.docs.map((d) => {
          // 'estimate': a note written on this device shows its local time until the server stamps it.
          const data = d.data({ serverTimestamps: 'estimate' })
          return {
            id: d.id,
            text: data.text ?? '',
            authorUid: data.authorUid ?? '',
            authorName: data.authorName ?? '',
            createdAt: data.createdAt?.toDate?.() ?? null,
          }
        })
      ),
    onError
  )
}

export async function postNote(
  circleId: string,
  input: { text: string; author: { uid: string; name: string } }
): Promise<void> {
  await addDoc(collection(db, 'circles', circleId, 'notes'), {
    text: input.text,
    authorUid: input.author.uid,
    authorName: input.author.name,
    createdAt: serverTimestamp(),
  })
}

export async function deleteNote(circleId: string, noteId: string): Promise<void> {
  await deleteDoc(doc(db, 'circles', circleId, 'notes', noteId))
}
