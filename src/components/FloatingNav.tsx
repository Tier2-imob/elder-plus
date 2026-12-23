import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useMemo, useState, type ComponentProps } from 'react'
import { Text, View, type LayoutChangeEvent, type TextStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { CountBadge } from '@/components/CountBadge'
import { startTabSwitch, type TabSwitch } from '@/components/tab-switch'
import { useColors, useReduceMotion, useTheme } from '@/theme/theme-context'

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

/** Medidas da pílula (em pontos): borda interna, espaço entre itens, e o miolo de cada item. */
const PAD_X = 10
const PAD_Y = 10
const GAP = 6
const ITEM_GAP = 8
const ITEM_PAD_Y = 14
const ICON = 22

type Size = { w: number; h: number }

/** Geometria fixa da barra, medida uma vez: largura de cada item fechado (só ícone) e aberto (com o nome). */
type Geometry = {
  idle: number[]
  full: number[]
  /** Onde começa cada item quando ELE é o escolhido (os anteriores estão fechados). */
  lefts: number[]
  height: number
}

/**
 * Barra flutuante de abas: uma pílula onde só o item escolhido mostra o nome, sobre um destaque terracota
 * que desliza (e muda de largura) até o novo item.
 *
 * Tudo da troca acontece na thread de interface: o toque é lido por um gesto (não pelo JavaScript), muda o
 * `switcher` e a tela e o destaque começam a se mover na hora, mesmo que o JavaScript esteja ocupado. O
 * `onCommit` avisa o React depois, só para atualizar a URL.
 *
 * O destaque não depende de medir os itens durante a troca: cada item é medido UMA vez, fechado e aberto,
 * numa cópia invisível; daí a posição e a largura do destaque são contas sobre esses números. Sem animações,
 * o destaque pula direto.
 */
export function FloatingNav({
  active,
  switcher,
  onCommit,
  bottomInset = 0,
  items,
  badges,
  hidden = false,
}: {
  /** Aba atual segundo o React (para acessibilidade e o primeiro desenho). */
  active: NavKey
  /** Estado da troca na thread de interface; os índices são as posições em `items`. */
  switcher: TabSwitch
  /** Chamado no JavaScript depois que a troca já começou na tela. */
  onCommit: (key: NavKey) => void
  bottomInset?: number
  /** Quais abas mostrar, na ordem (a mesma ordem dos índices do `switcher`). Sem isto, todas. */
  items?: NavKey[]
  /** Contador de novidades por aba (o Mural mostra os recados novos). */
  badges?: Partial<Record<NavKey, number>>
  /** Esconde a barra SEM desmontá-la. */
  hidden?: boolean
}) {
  const colors = useColors()
  const { contrast } = useTheme()
  // Sobre a barra amarela do tema escuro, o destaque da aba ativa é escuro com conteúdo amarelo.
  const highlight = contrast ? colors.onPrimary : colors.terracotta
  const activeContent = contrast ? colors.primary : colors.onPrimary
  const idleContent = colors.alpha(colors.onPrimary, 0.5)
  const reduceMotion = useReduceMotion()
  const animate = !reduceMotion
  const pressed = useSharedValue(-1)

  const list = useMemo(
    () => (items ? items.map((key) => NAV_ITEMS.find((item) => item.key === key)!).filter(Boolean) : NAV_ITEMS),
    [items],
  )
  const padX = list.length > 2 ? 20 : 24

  const [sizes, setSizes] = useState<Record<string, Size>>({})
  function handleMeasure(id: string, event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout
    // Escondida (display: none) a barra mede zero: isso não é uma medida e é ignorado.
    if (width <= 0 || height <= 0) return
    setSizes((prev) => (prev[id]?.w === width && prev[id]?.h === height ? prev : { ...prev, [id]: { w: width, h: height } }))
  }

  const geometry = useMemo<Geometry | null>(() => {
    const idle: number[] = []
    const full: number[] = []
    let height = 0
    for (const item of list) {
      const closed = sizes[`${item.key}:idle`]
      const open = sizes[`${item.key}:full`]
      if (!closed || !open) return null
      idle.push(closed.w)
      full.push(open.w)
      height = Math.max(height, closed.h, open.h)
    }
    const lefts = list.map((_, k) => {
      let x = PAD_X
      for (let j = 0; j < k; j++) x += idle[j] + GAP
      return x
    })
    return { idle, full, lefts, height }
  }, [sizes, list])

  const highlightStyle = useAnimatedStyle(() => {
    if (!geometry) return {}
    const f = switcher.from.value
    const t = switcher.to.value
    const p = switcher.nav.value
    const fromLeft = geometry.lefts[f] ?? 0
    const toLeft = geometry.lefts[t] ?? 0
    const fromW = geometry.full[f] ?? 0
    const toW = geometry.full[t] ?? 0
    return { width: fromW + (toW - fromW) * p, transform: [{ translateX: fromLeft + (toLeft - fromLeft) * p }] }
  })

  /** Troca pela acessibilidade (TalkBack), que chega pelo JavaScript. */
  function selectFromJs(index: number) {
    const current = switcher.to.value
    if (startTabSwitch(switcher, index, index > current ? 1 : -1, animate)) onCommit(list[index].key)
  }

  return (
    <View
      className="absolute left-0 right-0 items-center"
      style={{ bottom: bottomInset + 40, display: hidden ? 'none' : 'flex' }}
      pointerEvents="box-none"
    >
      {/* Cópia invisível que mede cada item fechado e aberto. Só muda se a fonte do sistema mudar. */}
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ position: 'absolute', left: 0, right: 0, top: 0, opacity: 0 }}
      >
        {list.flatMap((item) =>
          (['idle', 'full'] as const).map((variant) => (
            <View
              key={`${item.key}:${variant}`}
              style={{ position: 'absolute', left: 0, top: 0 }}
              onLayout={(event) => handleMeasure(`${item.key}:${variant}`, event)}
            >
              <ItemContent item={item} padX={padX} showLabel={variant === 'full'} color={activeContent} idleColor={idleContent} />
            </View>
          )),
        )}
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: GAP,
          paddingHorizontal: PAD_X,
          paddingVertical: PAD_Y,
          borderRadius: 999,
          backgroundColor: colors.primary,
          shadowColor: colors.heading,
          shadowOpacity: 0.22,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 10,
        }}
      >
        {/* O destaque fica atrás dos itens e acompanha o escolhido. */}
        {geometry ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                top: PAD_Y,
                height: geometry.height,
                borderRadius: geometry.height / 2,
                backgroundColor: highlight,
              },
              highlightStyle,
            ]}
          />
        ) : null}

        {list.map((item, index) => (
          <NavItemView
            key={item.key}
            item={item}
            index={index}
            isActive={item.key === active}
            badge={badges?.[item.key] ?? 0}
            geometry={geometry}
            padX={padX}
            switcher={switcher}
            pressed={pressed}
            animate={animate}
            highlight={highlight}
            activeContent={activeContent}
            idleContent={idleContent}
            onCommit={onCommit}
            onAccessibilitySelect={() => selectFromJs(index)}
          />
        ))}
      </View>
    </View>
  )
}

function NavItemView({
  item,
  index,
  isActive,
  badge,
  geometry,
  padX,
  switcher,
  pressed,
  animate,
  highlight,
  activeContent,
  idleContent,
  onCommit,
  onAccessibilitySelect,
}: {
  item: NavItem
  index: number
  isActive: boolean
  badge: number
  geometry: Geometry | null
  padX: number
  switcher: TabSwitch
  pressed: SharedValue<number>
  animate: boolean
  highlight: string
  activeContent: string
  idleContent: string
  onCommit: (key: NavKey) => void
  onAccessibilitySelect: () => void
}) {
  const key = item.key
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
          if (!success) return
          const current = switcher.to.value
          if (startTabSwitch(switcher, index, index > current ? 1 : -1, animate)) runOnJS(onCommit)(key)
        }),
    [pressed, index, switcher, animate, onCommit, key],
  )

  // Quanto este item está "aberto" (0 a 1), lido da troca em andamento.
  const idle = geometry?.idle[index] ?? 0
  const full = geometry?.full[index] ?? 0
  const itemStyle = useAnimatedStyle(() => {
    const t = switcher.to.value
    const f = switcher.from.value
    const p = switcher.nav.value
    const open = t === index ? p : f === index ? 1 - p : 0
    return {
      width: geometry ? idle + (full - idle) * open : undefined,
      opacity: pressed.value === index ? 0.8 : 1,
    }
  })
  const openStyle = useAnimatedStyle(() => {
    const t = switcher.to.value
    const f = switcher.from.value
    const p = switcher.nav.value
    return { opacity: t === index ? p : f === index ? 1 - p : 0 }
  })

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={badge > 0 ? `${item.label}, ${badge} novos` : item.label}
        accessibilityState={{ selected: isActive }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'activate') onAccessibilitySelect()
        }}
        style={[
          geometry
            ? { height: geometry.height, borderRadius: geometry.height / 2, overflow: 'hidden' }
            : // Antes da primeira medida: o próprio item escolhido é pintado, sem deslize.
              { borderRadius: 999, backgroundColor: isActive ? highlight : 'transparent' },
          itemStyle,
        ]}
      >
        {geometry ? (
          <ItemContent
            item={item}
            padX={padX}
            showLabel
            width={full}
            color={activeContent}
            idleColor={idleContent}
            openStyle={openStyle}
          />
        ) : (
          <ItemContent item={item} padX={padX} showLabel={isActive} color={activeContent} idleColor={idleContent} opened={isActive} />
        )}
        {badge > 0 ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: 4, right: 8 }}>
            <CountBadge count={badge} label={`${badge} novos`} />
          </View>
        ) : null}
      </Animated.View>
    </GestureDetector>
  )
}

/**
 * Miolo de um item: ícone e, se for o caso, o nome. É o mesmo na cópia de medida e na barra, então as
 * medidas batem. Na barra, o ícone claro e o nome aparecem conforme `openStyle` (o item abrindo).
 */
function ItemContent({
  item,
  padX,
  showLabel,
  width,
  color,
  idleColor,
  openStyle,
  opened = true,
}: {
  item: NavItem
  padX: number
  showLabel: boolean
  width?: number
  color: string
  idleColor: string
  openStyle?: ComponentProps<typeof Animated.View>['style']
  /** Sem `openStyle`: desenha o item aberto (true) ou fechado (false). */
  opened?: boolean
}) {
  const open = openStyle ?? { opacity: opened && showLabel ? 1 : 0 }
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: ITEM_GAP,
        paddingHorizontal: padX,
        paddingVertical: ITEM_PAD_Y,
        width,
      }}
    >
      <View>
        <MaterialIcons name={item.icon} size={ICON} color={idleColor} />
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, open]}>
          <MaterialIcons name={item.icon} size={ICON} color={color} />
        </Animated.View>
      </View>
      {showLabel ? (
        <Animated.View style={open}>
          <Text className="font-hanken-bold text-base" numberOfLines={1} style={{ color } as TextStyle}>
            {item.label}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  )
}
