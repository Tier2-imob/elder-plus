import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountProfilesScreen } from '@/screens/AccountProfilesScreen'
import { toPtMessage } from '@/services/firebase/auth-errors'
import { useAccount } from '@/state/account-context'

/** Runs an account action and turns any failure into an Error with the PT message for the screen. */
function inPortuguese<A extends unknown[]>(label: string, action: (...args: A) => Promise<void>) {
  return async (...args: A): Promise<void> => {
    try {
      await action(...args)
    } catch (e) {
      console.warn(`${label} failed`, e)
      throw new Error(toPtMessage(e))
    }
  }
}

export default function AccountProfiles() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { account, addProfile, setProfileActive, selectProfile } = useAccount()

  if (!account) return null

  return (
    <AccountProfilesScreen
      roles={account.roles}
      inactiveRoles={account.inactiveRoles ?? []}
      activeRole={account.activeRole}
      topInset={insets.top}
      onAddProfile={inPortuguese('addProfile', addProfile)}
      onSelect={inPortuguese('selectProfile', selectProfile)}
      onSetActive={inPortuguese('setProfileActive', setProfileActive)}
      onBack={() => router.back()}
    />
  )
}
