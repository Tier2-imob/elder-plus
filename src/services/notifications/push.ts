/**
 * Notificações push no aparelho: permissão, canais do Android, registro do aparelho e toque na notificação.
 *
 * O `expo-notifications` é carregado só quando precisa (import dinâmico): numa build antiga, sem o módulo
 * nativo, ou sem o google-services.json (necessário para o token do FCM), tudo aqui vira "indisponível" em
 * vez de derrubar o app.
 */
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore'

import { db } from '@/services/firebase/config'
import { CATEGORY_INFO, NOTIFICATION_CATEGORIES } from './categories.ts'

type Notifications = typeof import('expo-notifications')

/** Telas que uma notificação pode abrir (o servidor só manda uma destas). */
export const ALLOWED_ROUTES = ['/mural', '/care', '/explore', '/account-emergency'] as const
export type NotificationRoute = (typeof ALLOWED_ROUTES)[number]

export const routeOf = (data: unknown): NotificationRoute | null => {
  const route = (data as { route?: unknown } | null | undefined)?.route
  return typeof route === 'string' && (ALLOWED_ROUTES as readonly string[]).includes(route) ? (route as NotificationRoute) : null
}

/** unsupported: sem o módulo nativo; undetermined: ainda não perguntou; blocked: negou e o Android não pergunta de novo. */
export type PermissionState = 'unsupported' | 'undetermined' | 'granted' | 'denied' | 'blocked'

let cached: Promise<Notifications | null> | undefined

function load(): Promise<Notifications | null> {
  cached ??= import('expo-notifications').then(
    (m) => m,
    (e) => {
      console.warn('expo-notifications indisponível nesta build', e)
      return null
    }
  )
  return cached
}

/** Como a notificação se comporta com o app aberto: aparece como aviso no topo, com som. */
export async function configureForeground(): Promise<void> {
  const N = await load()
  if (!N) return
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  })
}

/** Cria um canal por categoria (o som e a vibração ficam ajustáveis pelas configurações do Android). */
export async function setupChannels(): Promise<void> {
  const N = await load()
  if (!N) return
  for (const key of NOTIFICATION_CATEGORIES) {
    const info = CATEGORY_INFO[key]
    const high = info.importance === 'high'
    await N.setNotificationChannelAsync(info.channelId, {
      name: info.label,
      description: info.description,
      importance: high ? N.AndroidImportance.HIGH : N.AndroidImportance.DEFAULT,
      vibrationPattern: high ? [0, 300, 200, 300] : undefined,
      lightColor: '#11375C',
    })
  }
}

function toState(p: { status: string; granted: boolean; canAskAgain: boolean }): PermissionState {
  if (p.granted || p.status === 'granted') return 'granted'
  if (p.status === 'undetermined') return 'undetermined'
  return p.canAskAgain ? 'denied' : 'blocked'
}

export async function getPermissionState(): Promise<PermissionState> {
  const N = await load()
  if (!N) return 'unsupported'
  try {
    return toState(await N.getPermissionsAsync())
  } catch (e) {
    console.warn('getPermissionsAsync failed', e)
    return 'unsupported'
  }
}

/** Pede a permissão (no Android 13 ou mais novo o sistema mostra a janela; antes disso já vem concedida). */
export async function requestPermission(): Promise<PermissionState> {
  const N = await load()
  if (!N) return 'unsupported'
  try {
    // O Android 13 só mostra a janela depois que existe ao menos um canal.
    await setupChannels()
    return toState(await N.requestPermissionsAsync())
  } catch (e) {
    console.warn('requestPermissionsAsync failed', e)
    return 'unsupported'
  }
}

export type RegisterResult = 'ok' | 'no-permission' | 'unsupported'

const deviceRef = (uid: string, token: string) => doc(db, 'users', uid, 'devices', token)

/** Último token gravado nesta sessão (uid + token), para não gravar o mesmo de novo. */
let lastRegistered: string | null = null

/**
 * Grava o token deste aparelho em users/{uid}/devices (o servidor manda os avisos para esses aparelhos).
 * `knownToken` vem do aviso de troca de token; sem ele, o token é pedido ao sistema.
 *
 * Só grava se o token for novo nesta sessão. Isso é o que impede um laço: no Android, PEDIR o token
 * (getDevicePushTokenAsync) também dispara o aviso de "token novo" (addPushTokenListener), e esse aviso
 * chama esta função de novo.
 */
export async function registerDevice(uid: string, knownToken?: string): Promise<RegisterResult> {
  const N = await load()
  if (!N) return 'unsupported'
  try {
    await setupChannels()
    if ((await getPermissionState()) !== 'granted') return 'no-permission'
    const token = knownToken ?? (await N.getDevicePushTokenAsync()).data
    if (typeof token !== 'string' || !token) return 'unsupported'
    const key = `${uid}:${token}`
    if (lastRegistered === key) return 'ok'
    lastRegistered = key
    try {
      await setDoc(deviceRef(uid, token), { token, platform: 'android', updatedAt: serverTimestamp() })
    } catch (e) {
      // Falhou: deixa tentar de novo na próxima vez.
      if (lastRegistered === key) lastRegistered = null
      throw e
    }
    return 'ok'
  } catch (e) {
    // Sem o google-services.json na build não há token do FCM: o app segue funcionando, sem push.
    console.warn('registerDevice failed', e)
    return 'unsupported'
  }
}

/** Tira este aparelho da lista (ao sair da conta), para ele parar de receber os avisos dela. */
export async function unregisterDevice(uid: string): Promise<void> {
  const N = await load()
  if (!N) return
  try {
    const token = await N.getDevicePushTokenAsync()
    lastRegistered = null
    if (typeof token.data === 'string' && token.data) await deleteDoc(deviceRef(uid, token.data))
  } catch (e) {
    console.warn('unregisterDevice failed', e)
  }
}

/**
 * Avisa quando o token do aparelho muda (o FCM pode trocá-lo), já com o token; devolve a função que cancela.
 * Atenção: no Android o aviso também chega a cada getDevicePushTokenAsync, mesmo sem mudança.
 */
export function onTokenChange(callback: (token: string | undefined) => void): () => void {
  let remove: (() => void) | undefined
  let cancelled = false
  void load().then((N) => {
    if (!N || cancelled) return
    const sub = N.addPushTokenListener((t) => callback(typeof t?.data === 'string' ? t.data : undefined))
    remove = () => sub.remove()
  })
  return () => {
    cancelled = true
    remove?.()
  }
}

/** A tela a abrir por toque numa notificação: a que abriu o app (se foi por ela) e as seguintes. */
export function onNotificationTap(callback: (route: NotificationRoute) => void): () => void {
  let remove: (() => void) | undefined
  let cancelled = false
  void load().then(async (N) => {
    if (!N || cancelled) return
    const sub = N.addNotificationResponseReceivedListener((response) => {
      const route = routeOf(response.notification.request.content.data)
      if (route) callback(route)
    })
    remove = () => sub.remove()
    try {
      const last = await N.getLastNotificationResponseAsync()
      const route = routeOf(last?.notification.request.content.data)
      if (route && !cancelled) {
        callback(route)
        await N.clearLastNotificationResponseAsync()
      }
    } catch (e) {
      console.warn('getLastNotificationResponse failed', e)
    }
  })
  return () => {
    cancelled = true
    remove?.()
  }
}
