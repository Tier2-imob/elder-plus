import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountCategoriesScreen } from '@/screens/AccountCategoriesScreen'
import { useAccount } from '@/state/account-context'
import { useTaskCategories } from '@/state/task-categories-context'

export default function AccountCategories() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { account } = useAccount()
  const { categories, create, update, remove } = useTaskCategories()

  if (!account) return null

  return (
    <AccountCategoriesScreen
      categories={categories}
      topInset={insets.top}
      onCreate={async (fields) => {
        await create(fields)
      }}
      onUpdate={update}
      onDelete={remove}
      onBack={() => router.back()}
    />
  )
}
