import { addDoc, collection, serverTimestamp } from 'firebase/firestore'

import { db } from './config'

/**
 * Registra que o botão de emergência foi acionado. As Cloud Functions mandam a notificação ao resto
 * do círculo (firestore.rules: só um membro ativo grava, em seu próprio nome; ninguém lê pelo app).
 */
export async function notifyEmergency(circleId: string, uid: string, name: string): Promise<void> {
  await addDoc(collection(db, 'circles', circleId, 'emergencyEvents'), {
    by: uid,
    byName: name.slice(0, 80),
    at: serverTimestamp(),
  })
}
