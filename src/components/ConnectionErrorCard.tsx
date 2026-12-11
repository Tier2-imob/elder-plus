import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, View } from 'react-native'
import { useColors } from '@/theme/theme-context'

/**
 * Connection failure: a clear message and "Tentar de novo". Used wherever the app could not load
 * what it needs (circles, tasks) instead of pretending there is nothing.
 */
export function ConnectionErrorCard({
  message = 'Não foi possível carregar. Verifique sua conexão com a internet e tente de novo.',
  onRetry,
}: {
  message?: string
  onRetry: () => void
}) {
  const colors = useColors()
  return (
    <View
      className="rounded-3xl p-5"
      style={{ backgroundColor: colors.alpha(colors.terracotta, 0.1), borderWidth: 1.4, borderColor: colors.terracotta }}
    >
      <View className="flex-row items-center gap-3 mb-2">
        <MaterialIcons name="wifi-off" size={26} color={colors.notice} />
        <Text accessibilityRole="header" className="flex-1 font-hanken-extrabold text-notice text-lg">
          Sem conexão
        </Text>
      </View>
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        className="font-hanken text-ink text-[15px] leading-[22px]"
      >
        {message}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tentar de novo"
        onPress={onRetry}
        className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl mt-4 bg-primary active:opacity-90"
      >
        <MaterialIcons name="refresh" size={22} color={colors.onPrimary} />
        <Text className="font-hanken-bold text-base text-onPrimary">Tentar de novo</Text>
      </Pressable>
    </View>
  )
}
