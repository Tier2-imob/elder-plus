import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountEmergencyScreen } from '@/screens/AccountEmergencyScreen'
import { useAccount } from '@/state/account-context'
import { useEmergencyContacts } from '@/state/emergency-contacts-context'

export default function AccountEmergency() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { account } = useAccount()
  const { contacts, create, update, remove } = useEmergencyContacts()

  if (!account) return null

  return (
    <AccountEmergencyScreen
      contacts={contacts}
      topInset={insets.top}
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      onBack={() => router.back()}
    />
  )
}
