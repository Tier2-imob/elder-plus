import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DeleteAccountModal } from '@/components/DeleteAccountModal'
import { choosePhoto } from '@/components/photo-chooser'
import { AVATAR_PRESET } from '@/services/photos'
import { AccountScreen } from '@/screens/AccountScreen'
import { useAccount } from '@/state/account-context'
import { formatPhone } from '@/services/person-data'
import { useEmergencyContacts } from '@/state/emergency-contacts-context'
import { useTaskCategories } from '@/state/task-categories-context'

export default function Account() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { account, signOut, setPhoto } = useAccount()
  const { categories } = useTaskCategories()
  const { contacts } = useEmergencyContacts()
  const [deleting, setDeleting] = useState(false)

  if (!account) return null

  return (
    <>
    <AccountScreen
      name={account.name}
      roles={account.roles}
      inactiveRoles={account.inactiveRoles ?? []}
      activeRole={account.activeRole}
      categoriesCount={categories.length}
      emergencySubtitle={
        contacts.length === 0
          ? 'Nenhum cadastrado'
          : contacts.length === 1
            ? `${contacts[0].name} · ${formatPhone(contacts[0].phone)}`
            : `${contacts.length} contatos`
      }
      topInset={insets.top}
      hasPhoto={!!account.photo}
      onChangePhoto={() =>
        choosePhoto({ title: 'Foto de perfil', preset: AVATAR_PRESET, hasPhoto: !!account.photo, onChange: setPhoto })
      }
      onOpenProfiles={() => router.push('/account-profiles')}
      onOpenCategories={() => router.push('/account-categories')}
      onOpenEmergency={() => router.push('/account-emergency')}
      onOpenTerms={() => router.push('/terms')}
      onOpenPrivacy={() => router.push('/privacy')}
      // No navigation: RootNavigator sends a signed-out user to the start screen.
      onSignOut={() => void signOut()}
      onDeleteAccount={() => setDeleting(true)}
      onBack={() => router.back()}
    />
    {deleting ? <DeleteAccountModal uid={account.uid} onClose={() => setDeleting(false)} /> : null}
    </>
  )
}
