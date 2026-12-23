import { doc, getDoc, setDoc } from 'firebase/firestore'

import { db } from '@/services/firebase/config'
import { DEFAULT_PREFS, normalizePrefs, type NotificationPrefs } from './categories.ts'

const prefsRef = (uid: string) => doc(db, 'users', uid, 'settings', 'notifications')

/** As preferências da pessoa (o que faltar vem do padrão). Sem rede, devolve o padrão. */
export async function loadPrefs(uid: string): Promise<NotificationPrefs> {
  try {
    const snap = await getDoc(prefsRef(uid))
    return normalizePrefs(snap.data())
  } catch (e) {
    console.warn('loadPrefs failed', e)
    return DEFAULT_PREFS
  }
}

/** Grava as preferências inteiras (o servidor lê este documento antes de cada envio). */
export async function savePrefs(uid: string, prefs: NotificationPrefs): Promise<void> {
  await setDoc(prefsRef(uid), prefs)
}
