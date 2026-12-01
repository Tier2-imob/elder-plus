import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'

import { db } from './config'

/** users/{uid}/taskCategories/{id}: a category the user made (name + color), + its id. */
export type TaskCategoryDoc = { id: string; label: string; color: string }

export type TaskCategoryFields = { label: string; color: string }

const categoriesOf = (uid: string) => collection(db, 'users', uid, 'taskCategories')

/** The user's categories, oldest first. */
export async function listTaskCategories(uid: string): Promise<TaskCategoryDoc[]> {
  const snap = await getDocs(query(categoriesOf(uid), orderBy('createdAt', 'asc')))
  return snap.docs.map((d) => ({ id: d.id, label: d.data().label ?? '', color: d.data().color ?? '#11375C' }))
}

export async function createTaskCategory(uid: string, fields: TaskCategoryFields): Promise<TaskCategoryDoc> {
  const data = { label: fields.label.trim().replace(/\s+/g, ' '), color: fields.color }
  const ref = await addDoc(categoriesOf(uid), { ...data, createdAt: serverTimestamp() })
  return { id: ref.id, ...data }
}

export async function updateTaskCategory(uid: string, id: string, fields: TaskCategoryFields): Promise<void> {
  await updateDoc(doc(categoriesOf(uid), id), {
    label: fields.label.trim().replace(/\s+/g, ' '),
    color: fields.color,
  })
}

export async function deleteTaskCategory(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(categoriesOf(uid), id))
}
