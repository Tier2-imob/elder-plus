import type { ReactNode } from 'react'
import { useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { useEffect } from 'react'

/** Duração e curva da entrada dos modais: curta e sem repique, para não cansar. */
const ENTER_MS = 300

/**
 * Cartão de modal que sobe da base da tela ("bottom sheet transition"). O fundo escurecido e a saída
 * ficam por conta do `Modal` (fade); aqui é só a entrada do cartão. Sem movimento para quem ligou
 * "remover animações" no Android.
 */
export function SheetCard({
  className,
  style,
  children,
}: {
  className?: string
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const reduceMotion = useReducedMotion()
  const { height } = useWindowDimensions()
  const progress = useSharedValue(reduceMotion ? 1 : 0)

  useEffect(() => {
    if (!reduceMotion) progress.value = withTiming(1, { duration: ENTER_MS, easing: Easing.out(Easing.cubic) })
  }, [reduceMotion, progress])

  const enter = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * height * 0.6 }] }))

  return (
    // Responder vazio: toques nas partes sem botão do cartão não chegam ao fundo (que fecha o modal).
    <Animated.View className={className} style={[style, enter]} onStartShouldSetResponder={() => true}>
      {children}
    </Animated.View>
  )
}
