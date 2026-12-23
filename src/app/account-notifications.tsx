import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Linking } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountNotificationsScreen } from '@/screens/AccountNotificationsScreen'
import { DEFAULT_PREFS, type NotificationPrefs } from '@/services/notifications/categories.ts'
import { loadPrefs, savePrefs } from '@/services/notifications/prefs'
import { useAccount } from '@/state/account-context'
import { useNotifications } from '@/state/notifications-context'

export default function AccountNotifications() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { account } = useAccount()
  const { permission, request } = useNotifications()
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS)
  const [loading, setLoading] = useState(true)
  const uid = account?.uid
  const latest = useRef(prefs)

  useEffect(() => {
    if (!uid) return
    let alive = true
    void loadPrefs(uid).then((p) => {
      if (!alive) return
      latest.current = p
      setPrefs(p)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [uid])

  if (!uid) return null

  function change(next: NotificationPrefs) {
    const before = latest.current
    latest.current = next
    setPrefs(next)
    // Se não gravar (sem rede), volta ao que estava: o que a tela mostra é o que o servidor vai usar.
    savePrefs(uid as string, next).catch((e) => {
      console.warn('savePrefs failed', e)
      latest.current = before
      setPrefs(before)
    })
  }

  return (
    <AccountNotificationsScreen
      permission={permission}
      prefs={prefs}
      loading={loading}
      topInset={insets.top}
      onRequestPermission={() => void request()}
      onOpenSystemSettings={() => void Linking.openSettings()}
      onChange={change}
      onBack={() => router.back()}
    />
  )
}
