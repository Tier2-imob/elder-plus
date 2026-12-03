import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountScreen } from '@/screens/AccountScreen'
import { useAccount } from '@/state/account-context'
import { useTaskCategories } from '@/state/task-categories-context'

export default function Account() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { account, signOut } = useAccount()
  const { categories } = useTaskCategories()

  if (!account) return null

  return (
    <AccountScreen
      name={account.name}
      roles={account.roles}
      inactiveRoles={account.inactiveRoles ?? []}
      activeRole={account.activeRole}
      categoriesCount={categories.length}
      topInset={insets.top}
      onOpenProfiles={() => router.push('/account-profiles')}
      onOpenCategories={() => router.push('/account-categories')}
      // No navigation: RootNavigator sends a signed-out user to the start screen.
      onSignOut={() => void signOut()}
      onBack={() => router.back()}
    />
  )
}
