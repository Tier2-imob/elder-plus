import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useColors, useTheme } from '@/theme/theme-context'

import { softEdge } from './TaskPickers'

/**
 * "Meus círculos": the care circles the user takes part in, as a titled section — one pill per
 * circle ("Dona Maria", "Seu João") and, when allowed, "+ Adicionar". Renders nothing with a single
 * circle and nothing to add.
 */
export function CircleSwitcher({
  circles,
  activeCircleId,
  onSelect,
  onAdd,
}: {
  circles: { id: string; name: string; inactive?: boolean }[]
  activeCircleId: string | null
  onSelect: (circleId: string) => void
  /** Absent when no other circle can be added (limit, no care profile). */
  onAdd?: () => void
}) {
  const colors = useColors()
  const { contrast } = useTheme()
  if (circles.length < 2 && !onAdd) return null

  return (
    <View className="mb-4">
    <Text accessibilityRole="header" className="font-hanken-bold text-heading text-lg mb-2">
      Meus círculos
    </Text>
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
      accessibilityLabel="Meus círculos de cuidado"
    >
      {circles.map((c) => {
        const active = c.id === activeCircleId
        return (
          <Pressable
            key={c.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Círculo de ${c.name}${c.inactive ? ', inativo' : ''}`}
            onPress={() => onSelect(c.id)}
            className="min-h-[48px] flex-row items-center gap-1.5 px-4 rounded-full active:opacity-70"
            style={{
              opacity: c.inactive && !active ? 0.6 : 1,
              backgroundColor: active ? colors.heading : colors.tint(0.06),
              borderWidth: 1.4,
              borderColor: active ? colors.heading : softEdge(colors, contrast),
            }}
          >
            <MaterialIcons
              name={c.inactive ? 'pause-circle-outline' : 'diversity-3'}
              size={18}
              color={active ? colors.onPrimary : colors.heading}
            />
            <Text className="font-hanken-bold text-[15px]" style={{ color: active ? colors.onPrimary : colors.heading }}>
              {c.name}
              {c.inactive ? ' · inativo' : ''}
            </Text>
          </Pressable>
        )
      })}
      {onAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Adicionar outro círculo de cuidado"
          onPress={onAdd}
          className="min-h-[48px] flex-row items-center gap-1 px-4 rounded-full border border-dashed active:opacity-70"
          style={{ borderColor: colors.primary }}
        >
          <MaterialIcons name="add" size={18} color={colors.heading} />
          <Text className="font-hanken-bold text-[15px] text-heading">Adicionar</Text>
        </Pressable>
      ) : null}
    </ScrollView>
    </View>
  )
}
