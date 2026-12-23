import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useRef, useState } from 'react'
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { useColors, useReduceMotion } from '@/theme/theme-context'

/** Mesma duração e curva do destaque da barra flutuante de abas (FloatingNav). */
const SLIDE_MS = 280
/** Borda interna do seletor (p-1.5). */
const PAD = 6

export type SegmentedTab<K extends string> = { key: K; label: string; icon: string }

/**
 * Seletor em segmentos (Rotina / Saúde / Família): o destaque desliza até o segmento escolhido, como o da
 * barra flutuante de navegação. Sem deslize para quem desligou as animações (o destaque só aparece no novo).
 *
 * Os segmentos têm a mesma largura, então a posição do destaque é uma conta (borda + índice × largura)
 * sobre a largura do seletor, que é medida uma vez e não muda ao trocar de segmento. Nada depende de medir
 * os segmentos durante a troca.
 */
export function SegmentedTabs<K extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: SegmentedTab<K>[]
  active: K
  onChange: (key: K) => void
}) {
  const colors = useColors()
  const reduceMotion = useReduceMotion()
  const [boxWidth, setBoxWidth] = useState(0)
  const segment = boxWidth > 0 ? (boxWidth - PAD * 2) / tabs.length : 0
  const index = Math.max(0, tabs.findIndex((tab) => tab.key === active))

  const x = useSharedValue(0)
  const placed = useRef(false)

  useEffect(() => {
    if (segment <= 0) return
    const target = PAD + index * segment
    if (!placed.current || reduceMotion) {
      // Primeira medida (ou sem animações): posiciona o destaque direto.
      x.value = target
      placed.current = true
      return
    }
    x.value = withTiming(target, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) })
  }, [index, segment, reduceMotion, x])

  const highlightStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))

  function handleLayout(event: LayoutChangeEvent) {
    const { width } = event.nativeEvent.layout
    if (width > 0) setBoxWidth((prev) => (prev === width ? prev : width))
  }

  return (
    <View className="flex-row rounded-2xl" style={{ padding: PAD, backgroundColor: colors.tint(0.07) }} onLayout={handleLayout}>
      {/* O destaque fica atrás dos segmentos e acompanha o escolhido. */}
      {segment > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', left: 0, top: PAD, bottom: PAD, width: segment, borderRadius: 12, backgroundColor: colors.heading },
            highlightStyle,
          ]}
        />
      ) : null}
      {tabs.map(({ key, label, icon }) => {
        const isActive = key === active
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: isActive }}
            onPress={() => onChange(key)}
            className="flex-1 items-center py-2.5 rounded-xl active:opacity-80"
          >
            <MaterialIcons name={icon as never} size={16} color={isActive ? colors.onPrimary : colors.muted} />
            <Text className="font-hanken-bold text-xs mt-0.5" style={{ color: isActive ? colors.onPrimary : colors.muted }}>
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
