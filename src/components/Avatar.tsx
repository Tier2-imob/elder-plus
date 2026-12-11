import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Image } from 'expo-image'
import { View } from 'react-native'

import { useAccount } from '@/state/account-context'
import { useColors, useTheme } from '@/theme/theme-context'

/**
 * A foto de perfil da conta, em círculo. Sem foto, mostra um ícone de pessoa como padrão.
 */
export function Avatar({ size = 40 }: { size?: number }) {
  const colors = useColors()
  const { contrast } = useTheme()
  const { account } = useAccount()
  const photo = account?.photo
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center bg-primary/10 overflow-hidden"
      // Alto contraste: círculo amarelo cheio com o ícone escuro (em vez de um tom translúcido).
      style={{ width: size, height: size, borderRadius: size / 2, ...(contrast ? { backgroundColor: colors.primary } : null) }}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <MaterialIcons name="person" size={Math.round(size * 0.58)} color={contrast ? colors.onPrimary : colors.heading} />
      )}
    </View>
  )
}
