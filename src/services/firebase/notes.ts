import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'

import { db } from './config'

/** circles/{circleId}/notes/{noteId}: a message on the circle's mural (+ its id). */
export type NoteDoc = {
  id: string
  text: string
  authorUid: string
  authorName: string
  /** Set on a note sent to a single member (a `directNotes` doc): who it is for. */
  toUid?: string
  toName?: string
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
        snap.docs.map(toNote)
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


function toNote(d: QueryDocumentSnapshot<DocumentData>): NoteDoc {
  // 'estimate': a note written on this device shows its local time until the server stamps it.
  const data = d.data({ serverTimestamps: 'estimate' })
  return {
    id: d.id,
    text: data.text ?? '',
    authorUid: data.authorUid ?? '',
    authorName: data.authorName ?? '',
    toUid: data.toUid ?? undefined,
    toName: data.toName ?? undefined,
    createdAt: data.createdAt?.toDate?.() ?? null,
  }
}

const newestFirst = (a: NoteDoc, b: NoteDoc) => (b.createdAt?.getTime() ?? Infinity) - (a.createdAt?.getTime() ?? Infinity)

/**
 * Live lists of the notes sent to ONE member: the ones this user received and the ones this user sent
 * (circles/{id}/directNotes). Two queries, because the rules only let a user read the notes where they
 * are the recipient or the author, and a query has to say which. Newest first.
 */
export function observeDirectNotes(
  circleId: string,
  uid: string,
  onNext: (received: NoteDoc[], sent: NoteDoc[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const col = collection(db, 'circles', circleId, 'directNotes')
  let received: NoteDoc[] = []
  let sent: NoteDoc[] = []
  const emit = () => onNext(received, sent)
  const stopReceived = onSnapshot(
    query(col, where('toUid', '==', uid)),
    (snap) => {
      received = snap.docs.map(toNote).sort(newestFirst)
      emit()
    },
    onError
  )
  const stopSent = onSnapshot(
    query(col, where('authorUid', '==', uid)),
    (snap) => {
      sent = snap.docs.map(toNote).sort(newestFirst)
      emit()
    },
    onError
  )
  return () => {
    stopReceived()
    stopSent()
  }
}

export async function postDirectNote(
  circleId: string,
  input: { text: string; author: { uid: string; name: string }; to: { uid: string; name: string } }
): Promise<void> {
  await addDoc(collection(db, 'circles', circleId, 'directNotes'), {
    text: input.text,
    authorUid: input.author.uid,
    authorName: input.author.name,
    toUid: input.to.uid,
    toName: input.to.name,
    createdAt: serverTimestamp(),
  })
}

export async function deleteDirectNote(circleId: string, noteId: string): Promise<void> {
  await deleteDoc(doc(db, 'circles', circleId, 'directNotes', noteId))
}

/** When the user last looked at each kind of note in a circle (users/{uid}/noteReads/{circleId}). */
export async function getNoteReads(uid: string, circleId: string): Promise<{ circle: Date | null; direct: Date | null }> {
  const snap = await getDoc(doc(db, 'users', uid, 'noteReads', circleId))
  const data = snap.data()
  return { circle: data?.circle?.toDate?.() ?? null, direct: data?.direct?.toDate?.() ?? null }
}

/** Stamps "looked at the notes of this kind just now" with the server's clock. */
export async function markNotesSeen(uid: string, circleId: string, kind: 'circle' | 'direct'): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'noteReads', circleId), { [kind]: serverTimestamp() }, { merge: true })
}
