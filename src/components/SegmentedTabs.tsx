import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useRef, useState } from 'react'
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { useColors, useReduceMotion } from '@/theme/theme-context'

/** Mesma duração e curva do destaque da barra flutuante de abas (FloatingNav). */
const SLIDE_MS = 280

type Rect = { x: number; y: number; width: number; height: number }

export type SegmentedTab<K extends string> = { key: K; label: string; icon: string }

/**
 * Seletor em segmentos (Rotina / Saúde / Família): o destaque desliza até o segmento escolhido, como o da
 * barra flutuante de navegação. Sem deslize para quem desligou as animações (o destaque só aparece no novo).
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
  const [rects, setRects] = useState<Partial<Record<K, Rect>>>({})
  const target = rects[active]

  const x = useSharedValue(0)
  const width = useSharedValue(0)
  const placed = useRef(false)

  useEffect(() => {
    if (!target) return
    if (!placed.current || reduceMotion) {
      // Primeira medida (ou sem animações): posiciona o destaque direto.
      x.value = target.x
      width.value = target.width
      placed.current = true
      return
    }
    const timing = { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) }
    x.value = withTiming(target.x, timing)
    width.value = withTiming(target.width, timing)
  }, [target, reduceMotion, x, width])

  const highlightStyle = useAnimatedStyle(() => ({ width: width.value, transform: [{ translateX: x.value }] }))

  function handleLayout(key: K, event: LayoutChangeEvent) {
    const { x: left, y, width: w, height } = event.nativeEvent.layout
    setRects((prev) => {
      const old = prev[key]
      if (old && old.x === left && old.y === y && old.width === w && old.height === height) return prev
      return { ...prev, [key]: { x: left, y, width: w, height } }
    })
  }

  return (
    <View className="flex-row rounded-2xl p-1.5" style={{ backgroundColor: colors.tint(0.07) }}>
      {/* O destaque fica atrás dos segmentos e acompanha o escolhido. */}
      {target ? (
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', left: 0, top: target.y, height: target.height, borderRadius: 12, backgroundColor: colors.heading },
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
            onLayout={(e) => handleLayout(key, e)}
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
