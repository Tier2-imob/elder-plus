import { useRouter } from 'expo-router'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'

import {
  configureForeground,
  getPermissionState,
  onNotificationTap,
  onTokenChange,
  registerDevice,
  requestPermission,
  type NotificationRoute,
  type PermissionState,
} from '@/services/notifications/push'
import { useAccount } from '@/state/account-context'

type NotificationsValue = {
  /** Estado da permissão de notificações neste aparelho. */
  permission: PermissionState
  /** Pede a permissão (e registra o aparelho se for concedida). */
  request: () => Promise<PermissionState>
}

const NotificationsContext = createContext<NotificationsValue>({
  permission: 'undetermined',
  request: async () => 'undetermined',
})

/**
 * Notificações push: acompanha a permissão, registra o aparelho da conta logada (para o servidor saber
 * para onde mandar) e abre a tela certa quando a pessoa toca numa notificação.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { account } = useAccount()
  const router = useRouter()
  const uid = account?.uid
  const [permission, setPermission] = useState<PermissionState>('undetermined')
  const pendingRoute = useRef<NotificationRoute | null>(null)

  // Com o app aberto a notificação aparece como aviso no topo.
  useEffect(() => {
    void configureForeground()
  }, [])

  // A permissão pode mudar nas configurações do Android: confere de novo ao voltar para o app.
  useEffect(() => {
    let alive = true
    const check = () => void getPermissionState().then((p) => alive && setPermission(p))
    check()
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check())
    return () => {
      alive = false
      sub.remove()
    }
  }, [])

  // Registra este aparelho na conta (e de novo se o token mudar).
  useEffect(() => {
    if (!uid || permission !== 'granted') return
    void registerDevice(uid)
    return onTokenChange((token) => void registerDevice(uid, token))
  }, [uid, permission])

  // Toque numa notificação: vai para a tela dela (se a conta ainda está carregando, espera).
  useEffect(() => {
    return onNotificationTap((route) => {
      pendingRoute.current = route
      if (uid) {
        pendingRoute.current = null
        router.navigate(route as never)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (uid && pendingRoute.current) {
      const route = pendingRoute.current
      pendingRoute.current = null
      router.navigate(route as never)
    }
  }, [uid, router])

  const request = useCallback(async () => {
    const next = await requestPermission()
    setPermission(next)
    return next
  }, [])

  const value = useMemo(() => ({ permission, request }), [permission, request])
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export const useNotifications = () => useContext(NotificationsContext)
