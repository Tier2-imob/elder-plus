/**
 * Envio de verdade: lê as preferências e os aparelhos de cada pessoa, confere o que ela quer receber e
 * manda pelo Firebase Cloud Messaging. Aparelhos cujo token morreu são apagados da lista.
 */
import { getFirestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'

import { normalizePrefs, type NotificationPrefs } from '../../../src/services/notifications/categories.ts'
import { allowed, buildMessage, isDeadToken, type PushMessage } from '../core/delivery.ts'
import { localParts } from '../core/time.ts'
import type { Outgoing } from '../core/types.ts'

type Target = { prefs: NotificationPrefs; devices: { id: string; token: string }[] }

async function loadTarget(uid: string): Promise<Target> {
  const db = getFirestore()
  const [prefsSnap, devicesSnap] = await Promise.all([
    db.doc(`users/${uid}/settings/notifications`).get(),
    db.collection(`users/${uid}/devices`).get(),
  ])
  const devices = devicesSnap.docs
    .map((d) => ({ id: d.id, token: d.get('token') as unknown }))
    .filter((d): d is { id: string; token: string } => typeof d.token === 'string' && d.token.length > 0)
  return { prefs: normalizePrefs(prefsSnap.data()), devices }
}

/** Envia as notificações. Nunca lança: um aviso que falha não pode derrubar a função nem os outros avisos. */
export async function deliver(items: Outgoing[], now: Date = new Date()): Promise<{ sent: number; skipped: number }> {
  if (items.length === 0) return { sent: 0, skipped: 0 }
  const hour = localParts(now).hour
  const db = getFirestore()
  const messaging = getMessaging()

  const targets = new Map<string, Target>()
  for (const uid of new Set(items.map((i) => i.uid))) {
    try {
      targets.set(uid, await loadTarget(uid))
    } catch (e) {
      console.error('notificacoes: falha ao ler preferências/aparelhos', uid, e)
    }
  }

  const messages: { message: PushMessage; uid: string; deviceId: string }[] = []
  let skipped = 0
  for (const { uid, note } of items) {
    const target = targets.get(uid)
    if (!target || !allowed(target.prefs, note, hour)) {
      skipped++
      continue
    }
    for (const device of target.devices) {
      messages.push({ message: buildMessage(device.token, note, target.prefs), uid, deviceId: device.id })
    }
  }
  if (messages.length === 0) return { sent: 0, skipped }

  let sent = 0
  // sendEach aceita até 500 mensagens por chamada.
  for (let i = 0; i < messages.length; i += 500) {
    const chunk = messages.slice(i, i + 500)
    try {
      const result = await messaging.sendEach(chunk.map((m) => m.message))
      await Promise.all(
        result.responses.map(async (response, index) => {
          if (response.success) {
            sent++
            return
          }
          const code = (response.error as { code?: string } | undefined)?.code
          if (isDeadToken(code)) {
            const { uid, deviceId } = chunk[index]
            await db.doc(`users/${uid}/devices/${deviceId}`).delete().catch(() => undefined)
          } else {
            console.warn('notificacoes: envio falhou', code)
          }
        })
      )
    } catch (e) {
      console.error('notificacoes: falha no envio', e)
    }
  }
  return { sent, skipped }
}
