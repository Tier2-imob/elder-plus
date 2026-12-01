import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountScreen } from '@/screens/AccountScreen'
import { toPtMessage } from '@/services/firebase/auth-errors'
import { useAccount } from '@/state/account-context'
import { useTaskCategories } from '@/state/task-categories-context'

export default function Account() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { account, addProfile, signOut } = useAccount()
  const taskCategories = useTaskCategories()

  if (!account) return null

  return (
    <AccountScreen
      name={account.name}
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
      categories={taskCategories.categories}
      onCreateCategory={async (fields) => {
        await taskCategories.create(fields)
      }}
      onUpdateCategory={taskCategories.update}
      onDeleteCategory={taskCategories.remove}
      // No navigation: RootNavigator sends a signed-out user to the start screen.
      onSignOut={() => void signOut()}
      onBack={() => router.back()}
    />
  )
}
