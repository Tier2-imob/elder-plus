import {
  CATEGORY_INFO,
  shouldDeliver,
  type NotificationPrefs,
} from '../../../src/services/notifications/categories.ts'
import type { Note } from './types.ts'

/** Cor da notificação na bandeja (o azul do Elder+). */
export const NOTIFICATION_COLOR = '#11375C'

/** Mensagem do Firebase Cloud Messaging para um aparelho (só os campos que usamos). */
export type PushMessage = {
  token: string
  notification: { title: string; body: string }
  data: { route: string; category: string }
  android: {
    priority: 'high' | 'normal'
    notification: { channelId: string; color: string; tag?: string }
  }
}

/** Esta pessoa deve receber este aviso agora? (categoria ligada e silêncio da noite). */
export function allowed(prefs: NotificationPrefs, note: Note, hour: number): boolean {
  return shouldDeliver(prefs, note.category, note.urgent, hour)
}

/** Monta a mensagem de um aparelho: texto neutro, ou detalhado se a pessoa ligou "mostrar detalhes". */
export function buildMessage(token: string, note: Note, prefs: NotificationPrefs): PushMessage {
  const content = prefs.showDetails ? note.detailed : note.neutral
  return {
    token,
    notification: { title: content.title, body: content.body },
    data: { route: note.route, category: note.category },
    android: {
      // Alta para todos: são avisos que a pessoa espera ver na hora (e são poucos).
      priority: 'high',
      notification: {
        channelId: CATEGORY_INFO[note.category].channelId,
        color: NOTIFICATION_COLOR,
        ...(note.tag ? { tag: note.tag } : {}),
      },
    },
  }
}

/** Erros do FCM que significam "este token não existe mais": o aparelho é apagado da lista. */
export function isDeadToken(code: string | undefined): boolean {
  return code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token'
}
