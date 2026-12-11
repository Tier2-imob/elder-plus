import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, View } from 'react-native'
import { useColors } from '@/theme/theme-context'

/**
 * The alert on the home screen, right below the welcome card, while the account has no emergency contact: the same red
 * card the Família tab uses, tappable, opening the form to register one. It goes away as soon as there
 * is a contact.
 */
export function EmergencyMissingCard({ onPress }: { onPress: () => void }) {
  const colors = useColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nenhum contato de emergência cadastrado. Toque para cadastrar um."
      onPress={onPress}
      className="rounded-2xl p-4 mb-7 active:opacity-80"
      style={{ backgroundColor: colors.dangerTint(0.07), borderWidth: 1.6, borderColor: colors.danger }}
    >
      <View className="flex-row items-center gap-2 mb-2">
        <MaterialIcons name="emergency" size={22} color={colors.danger} />
        <Text className="flex-1 font-hanken-extrabold text-[17px]" style={{ color: colors.dangerDark }}>
          Contato de emergência
        </Text>
      </View>
      <Text className="font-hanken text-ink text-[15px] leading-[22px]">
        Nenhum contato de emergência definido. Cadastre alguém para chamar em caso de urgência.
      </Text>
      <View
        className="min-h-[52px] mt-3 flex-row items-center justify-center gap-2 rounded-2xl"
        style={{ backgroundColor: colors.danger }}
      >
        <MaterialIcons name="person-add" size={20} color={colors.onPrimary} />
        <Text className="font-hanken-bold text-base text-onPrimary">Cadastrar contato</Text>
      </View>
    </Pressable>
  )
}
