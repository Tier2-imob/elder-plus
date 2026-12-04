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

/** users/{uid}/emergencyContacts/{id}: someone to call in an emergency (+ its id). `phone` is digits only. */
export type EmergencyContactDoc = { id: string; name: string; phone: string; relation: string }

export type EmergencyContactFields = { name: string; phone: string; relation: string }

const contactsOf = (uid: string) => collection(db, 'users', uid, 'emergencyContacts')

const clean = (fields: EmergencyContactFields): EmergencyContactFields => ({
  name: fields.name.trim().replace(/\s+/g, ' '),
  phone: fields.phone,
  relation: fields.relation.trim().replace(/\s+/g, ' '),
})

/** The account's contacts, oldest first. */
export async function listEmergencyContacts(uid: string): Promise<EmergencyContactDoc[]> {
  const snap = await getDocs(query(contactsOf(uid), orderBy('createdAt', 'asc')))
  return snap.docs.map((d) => ({
    id: d.id,
    name: d.data().name ?? '',
    phone: d.data().phone ?? '',
    relation: d.data().relation ?? '',
  }))
}

export async function createEmergencyContact(uid: string, fields: EmergencyContactFields): Promise<EmergencyContactDoc> {
  const data = clean(fields)
  const ref = await addDoc(contactsOf(uid), { ...data, createdAt: serverTimestamp() })
  return { id: ref.id, ...data }
}

export async function updateEmergencyContact(uid: string, id: string, fields: EmergencyContactFields): Promise<void> {
  await updateDoc(doc(contactsOf(uid), id), clean(fields))
}

export async function deleteEmergencyContact(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(contactsOf(uid), id))
}
