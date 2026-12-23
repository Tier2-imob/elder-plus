import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import { useColors, useReduceMotion } from '@/theme/theme-context'

/** Mesma duração e curva do destaque da barra flutuante de abas (FloatingNav). */
const SLIDE_MS = 280
const EASE = Easing.out(Easing.cubic)
/** Borda interna do seletor. */
const PAD = 6

export type SegmentedTab<K extends string> = { key: K; label: string; icon: string }

/**
 * Seletor em segmentos (Rotina / Saúde / Família): o destaque desliza até o segmento escolhido, como o da
 * barra flutuante de navegação.
 *
 * Como na barra de abas, a troca acontece na thread de interface: o toque é lido por um gesto e muda
 * `selection` (o índice escolhido) e o destaque na hora, mesmo com o JavaScript ocupado. As cores do texto
 * acompanham o destaque ali mesmo. O `onChange` avisa o React depois.
 *
 * Os segmentos têm a mesma largura, então a posição do destaque é uma conta (borda + posição × largura)
 * sobre a largura do seletor, medida uma vez. Sem animações, o destaque pula direto.
 */
export function SegmentedTabs<K extends string>({
  tabs,
  active,
  onChange,
  selection,
}: {
  tabs: SegmentedTab<K>[]
  /** Segmento atual segundo o React. Mudanças vindas de fora (um pedido da busca) movem o destaque. */
  active: K
  onChange: (key: K) => void
  /** Índice escolhido, na thread de interface: o conteúdo usa o mesmo valor para trocar junto. */
  selection: SharedValue<number>
}) {
  const colors = useColors()
  const reduceMotion = useReduceMotion()
  const animate = !reduceMotion
  const [boxWidth, setBoxWidth] = useState(0)
  const segment = boxWidth > 0 ? (boxWidth - PAD * 2) / tabs.length : 0
  const index = Math.max(0, tabs.findIndex((tab) => tab.key === active))

  /** Posição do destaque (0, 1, 2… e os valores no meio durante o deslize). */
  const position = useSharedValue(index)
  const pressed = useSharedValue(-1)

  // Avisos ao React já feitos por toques e ainda não refletidos em `active`.
  const sent = useRef<K[]>([])
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })
  const notify = useCallback((key: K) => {
    sent.current.push(key)
    onChangeRef.current(key)
  }, [])

  useEffect(() => {
    const at = sent.current.indexOf(active)
    if (at >= 0) {
      // Veio de um toque nosso: o destaque já está lá.
      sent.current.splice(0, at + 1)
      return
    }
    // Mudou por fora (ou a lista de segmentos mudou): o destaque segue o React.
    if (selection.get() === index && position.get() === index) return
    selection.set(index)
    position.set(animate ? withTiming(index, { duration: SLIDE_MS, easing: EASE }) : index)
  }, [active, index, animate, selection, position])

  const highlightStyle = useAnimatedStyle(() => ({ transform: [{ translateX: PAD + position.value * segment }] }))

  function handleLayout(event: LayoutChangeEvent) {
    const { width } = event.nativeEvent.layout
    if (width > 0) setBoxWidth((prev) => (prev === width ? prev : width))
  }

  return (
    <View
      style={{ flexDirection: 'row', borderRadius: 16, padding: PAD, backgroundColor: colors.tint(0.07) }}
      onLayout={handleLayout}
    >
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
      {tabs.map((tab, i) => (
        <Segment
          key={tab.key}
          tab={tab}
          index={i}
          isActive={tab.key === active}
          selection={selection}
          position={position}
          pressed={pressed}
          animate={animate}
          notify={notify}
          idleColor={colors.muted}
          activeColor={colors.onPrimary}
        />
      ))}
    </View>
  )
}

function Segment<K extends string>({
  tab,
  index,
  isActive,
  selection,
  position,
  pressed,
  animate,
  notify,
  idleColor,
  activeColor,
}: {
  tab: SegmentedTab<K>
  index: number
  isActive: boolean
  selection: SharedValue<number>
  position: SharedValue<number>
  pressed: SharedValue<number>
  animate: boolean
  notify: (key: K) => void
  idleColor: string
  activeColor: string
}) {
  const key = tab.key
  const tap = useMemo(
    () =>
      Gesture.Tap()
        .onBegin(() => {
          pressed.set(index)
        })
        .onFinalize(() => {
          pressed.set(-1)
        })
        .onEnd((_event, success) => {
          if (!success || selection.get() === index) return
          selection.set(index)
          position.set(animate ? withTiming(index, { duration: SLIDE_MS, easing: EASE }) : index)
          runOnJS(notify)(key)
        }),
    [pressed, selection, position, index, animate, notify, key],
  )

  /** Troca pela acessibilidade (TalkBack), que chega pelo JavaScript. */
  function selectFromJs() {
    if (selection.get() === index) return
    selection.set(index)
    position.set(animate ? withTiming(index, { duration: SLIDE_MS, easing: EASE }) : index)
    notify(key)
  }

  const itemStyle = useAnimatedStyle(() => ({ opacity: pressed.value === index ? 0.8 : 1 }))
  // A cor clara aparece conforme o destaque chega neste segmento.
  const lightStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(position.value - index)) }))

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: isActive }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'activate') selectFromJs()
        }}
        style={[{ flex: 1 }, itemStyle]}
      >
        <SegmentContent tab={tab} color={idleColor} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lightStyle]}>
          <SegmentContent tab={tab} color={activeColor} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  )
}

function SegmentContent({ tab, color }: { tab: SegmentedTab<string>; color: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 10 }}>
      <MaterialIcons name={tab.icon as never} size={16} color={color} />
      <Text className="font-hanken-bold text-xs mt-0.5" style={{ color }}>
        {tab.label}
      </Text>
    </View>
  )
}

/**
 * Conteúdo de um segmento. Todos ficam montados; só o escolhido fica na tela (os outros ficam fora dela,
 * sem receber toques). Quem decide é `selection`, na thread de interface, então a troca é imediata mesmo
 * com o JavaScript ocupado, e cada segmento guarda a própria rolagem.
 */
export function SegmentPane({
  index,
  selection,
  active,
  children,
}: {
  index: number
  selection: SharedValue<number>
  /** Segundo o React: só o escolhido é lido pelo leitor de tela. */
  active: boolean
  children: ReactNode
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: selection.value === index ? 0 : 100000 }],
  }))
  return (
    <Animated.View
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, style]}
    >
      {children}
    </Animated.View>
  )
}
