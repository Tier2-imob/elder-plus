import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { MuralScreen } from '@/screens/MuralScreen'

export function MuralTab() {
  const insets = useSafeAreaInsets()
  return <MuralScreen topInset={insets.top} bottomInset={insets.bottom} />
}
