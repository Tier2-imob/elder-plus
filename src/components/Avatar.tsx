import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { View } from 'react-native'
import { useColors } from '@/theme/theme-context'

/**
 * The user's profile picture, in a circle. For now it is always a placeholder (a person icon);
 * when photos exist, the picture goes here and the placeholder stays as the fallback.
 */
export function Avatar({ size = 40 }: { size?: number }) {
  const colors = useColors()
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center bg-primary/10"
      style={{ width: size, height: size, borderRadius: size / 2 }}
    >
      <MaterialIcons name="person" size={Math.round(size * 0.58)} color={colors.heading} />
    </View>
  )
}
