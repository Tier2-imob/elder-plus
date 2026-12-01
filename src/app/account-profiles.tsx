import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountProfilesScreen } from '@/screens/AccountProfilesScreen'
import { toPtMessage } from '@/services/firebase/auth-errors'
import { useAccount } from '@/state/account-context'

export default function AccountProfiles() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { account, addProfile } = useAccount()

  if (!account) return null

  return (
    <AccountProfilesScreen
      roles={account.roles}
      topInset={insets.top}
      onAddProfile={async (role) => {
        try {
          await addProfile(role)
        } catch (e) {
          console.warn('addProfile failed', e)
          throw new Error(toPtMessage(e))
        }
      }}
      onBack={() => router.back()}
    />
  )
}
