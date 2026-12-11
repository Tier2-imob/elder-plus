import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useRef, useState } from 'react'
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { CountBadge } from '@/components/CountBadge'
import { useColors, useTheme } from '@/theme/theme-context'

export type NavKey = 'explore' | 'care' | 'mural'

type NavItem = {
  key: NavKey
  label: string
  icon: keyof typeof MaterialIcons.glyphMap
}

const NAV_ITEMS: NavItem[] = [
  { key: 'explore', label: 'Explorar', icon: 'search' },
  { key: 'care', label: 'Cuidados', icon: 'medical-services' },
  { key: 'mural', label: 'Mural', icon: 'forum' },
]

const SLIDE_MS = 280

type Rect = { x: number; y: number; width: number; height: number }

/**
 * The floating bottom navigation: a compact pill where only the selected item shows its name, on a
 * terracotta highlight that slides (and resizes) to the newly selected item. Rendered once by the
 * tabs layout, so it persists across screens and the transition is seen. With "reduce motion" on,
 * the highlight jumps.
 *
 * The items have different widths (the selected one carries its name), so each reports its rect
 * through onLayout (kept in React state, merged functionally so no report is lost) and the highlight
 * follows the selected one's rect.
 */
export function FloatingNav({
  active,
  onPress,
  bottomInset = 0,
  items,
  badges,
  hidden = false,
}: {
  active: NavKey
  onPress: (key: NavKey) => void
  bottomInset?: number
  /** Quais abas mostrar, na ordem. Sem isto, todas. */
  items?: NavKey[]
  /** Contador de novidades por aba (o Mural mostra os recados novos). */
  badges?: Partial<Record<NavKey, number>>
  /** Esconde a barra SEM desmontá-la: ela guarda as medidas e o destaque não pisca quando volta. */
  hidden?: boolean
}) {
  const colors = useColors()
  const { contrast } = useTheme()
  // Sobre a barra amarela do tema escuro, o destaque da aba ativa é escuro com conteúdo amarelo.
  const highlight = contrast ? colors.onPrimary : colors.terracotta
  const activeContent = contrast ? colors.primary : colors.onPrimary
  const reduceMotion = useReducedMotion()
  const [rects, setRects] = useState<Partial<Record<NavKey, Rect>>>({})
  const target = rects[active]

  const x = useSharedValue(0)
  const width = useSharedValue(0)
  const placed = useRef(false)

  useEffect(() => {
    if (!target) return
    if (!placed.current || reduceMotion) {
      // First measurement (or reduced motion): put the highlight there, no sliding.
      x.value = target.x
      width.value = target.width
      placed.current = true
      return
    }
    const timing = { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) }
    x.value = withTiming(target.x, timing)
    width.value = withTiming(target.width, timing)
  }, [target, reduceMotion, x, width])

  const highlightStyle = useAnimatedStyle(() => ({
    width: width.value,
    transform: [{ translateX: x.value }],
  }))

  function handleLayout(key: NavKey, event: LayoutChangeEvent) {
    const { x: left, y, width: w, height } = event.nativeEvent.layout
    setRects((prev) => {
      const old = prev[key]
      if (old && old.x === left && old.y === y && old.width === w && old.height === height) return prev
      return { ...prev, [key]: { x: left, y, width: w, height } }
    })
  }

  return (
    <View
      className="absolute left-0 right-0 items-center"
      style={{ bottom: bottomInset + 40, display: hidden ? 'none' : 'flex' }}
      pointerEvents="box-none"
    >
      <View
        className="flex-row items-center gap-1.5 bg-primary rounded-full px-2.5 py-2.5"
        style={{
          shadowColor: colors.heading,
          shadowOpacity: 0.22,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 10,
        }}
      >
        {/* The terracotta highlight sits behind the items and follows the selected one. */}
        {target ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                top: target.y,
                height: target.height,
                borderRadius: target.height / 2,
                backgroundColor: highlight,
              },
              highlightStyle,
            ]}
          />
        ) : null}

        {NAV_ITEMS.filter((item) => !items || items.includes(item.key)).map((item) => {
          const isActive = item.key === active
          const badge = badges?.[item.key] ?? 0
          const crowded = (items?.length ?? NAV_ITEMS.length) > 2
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityLabel={badge > 0 ? `${item.label}, ${badge} novos` : item.label}
              accessibilityState={{ selected: isActive }}
              onPress={() => onPress(item.key)}
              onLayout={(event) => handleLayout(item.key, event)}
              className={`flex-row items-center gap-2 py-3.5 rounded-full active:opacity-80 ${crowded ? 'px-5' : 'px-6'}`}
              // Until the first measurement there is no highlight yet: paint the selected item itself.
              style={{ backgroundColor: !target && isActive ? highlight : 'transparent' }}
            >
              <MaterialIcons
                name={item.icon}
                size={22}
                color={isActive ? activeContent : colors.alpha(colors.onPrimary, 0.5)}
              />
              {isActive && <Text className="font-hanken-bold text-base" style={{ color: activeContent }}>{item.label}</Text>}
              {badge > 0 ? (
                <View pointerEvents="none" style={{ position: 'absolute', top: 4, right: 8 }}>
                  <CountBadge count={badge} label={`${badge} novos`} />
                </View>
              ) : null}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
