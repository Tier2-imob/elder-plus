import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, View } from 'react-native'
import { useColors } from '@/theme/theme-context'

/** Back button and title of a settings screen opened from "Minha conta". */
export function AccountSubHeader({
  title,
  description,
  onBack,
}: {
  title: string
  description?: string
  onBack: () => void
}) {
  const colors = useColors()
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        onPress={onBack}
        className="w-14 h-14 rounded-full items-center justify-center bg-surface border border-hairline mb-7 active:opacity-70"
      >
        <MaterialIcons name="arrow-back" size={22} color={colors.heading} />
      </Pressable>
      <Text accessibilityRole="header" className="font-hanken-extrabold text-heading text-[28px] leading-[34px] mb-2">
        {title}
      </Text>
      {description ? (
        <Text className="font-hanken text-muted text-[15px] leading-[22px] mb-6">{description}</Text>
      ) : (
        <View className="mb-5" />
      )}
    </View>
  )
}
