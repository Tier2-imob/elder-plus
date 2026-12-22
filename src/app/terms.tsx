import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { TERMS_OF_USE } from '@/legal/terms.ts'
import { LegalScreen } from '@/screens/LegalScreen'

/** Termos de Uso: abre com ou sem login (o cadastro e "Minha conta" apontam para cá). */
export default function Terms() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  return <LegalScreen doc={TERMS_OF_USE} topInset={insets.top} onBack={() => router.back()} />
}
