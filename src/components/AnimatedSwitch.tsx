import { useEffect } from 'react'
import { Pressable } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { useColors } from '@/theme/theme-context'

const TRACK_W = 52
const TRACK_H = 32
const THUMB = 24
const PAD = (TRACK_H - THUMB) / 2

/**
 * Interruptor com movimento: a bolinha desliza e a trilha muda de cor (200 ms). Sem movimento para
 * quem ligou "remover animações" no Android. É decorativo quando está dentro de uma linha que já
 * é um botão "switch" (a linha cuida da acessibilidade); sozinho, passe `accessibilityLabel`.
 */
export function AnimatedSwitch({
  value,
  onValueChange,
  accessibilityLabel,
  decorative = false,
}: {
  value: boolean
  onValueChange: (next: boolean) => void
  accessibilityLabel?: string
  decorative?: boolean
}) {
  const colors = useColors()
  const reduceMotion = useReducedMotion()
  const progress = useSharedValue(value ? 1 : 0)

  useEffect(() => {
    const target = value ? 1 : 0
    progress.value = reduceMotion ? target : withTiming(target, { duration: 200, easing: Easing.out(Easing.cubic) })
  }, [value, reduceMotion, progress])

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.faint, colors.primary]),
  }))
  const thumb = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.surface, colors.onPrimary]),
    transform: [{ translateX: interpolate(progress.value, [0, 1], [0, TRACK_W - THUMB - PAD * 2]) }],
  }))

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'auto'}
      onPress={() => onValueChange(!value)}
      hitSlop={8}
    >
      <Animated.View style={[{ width: TRACK_W, height: TRACK_H, borderRadius: TRACK_H / 2, padding: PAD }, track]}>
        <Animated.View
          style={[
            { width: THUMB, height: THUMB, borderRadius: THUMB / 2 },
            // Sombra leve para a bolinha não sumir sobre a trilha clara.
            { elevation: 2, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
            thumb,
          ]}
        />
      </Animated.View>
    </Pressable>
  )
}
