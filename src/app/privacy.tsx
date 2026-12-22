import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { PRIVACY_POLICY } from '@/legal/privacy.ts'
import { LegalScreen } from '@/screens/LegalScreen'

/** Política de Privacidade: abre com ou sem login (o cadastro e "Minha conta" apontam para cá). */
export default function Privacy() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  return <LegalScreen doc={PRIVACY_POLICY} topInset={insets.top} onBack={() => router.back()} />
}
