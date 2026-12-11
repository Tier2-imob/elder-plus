import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { MuralScreen } from '@/screens/MuralScreen'

export default function Mural() {
  const insets = useSafeAreaInsets()
  return <MuralScreen topInset={insets.top} bottomInset={insets.bottom} />
}
