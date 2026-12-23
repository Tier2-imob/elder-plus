import { Slot, useRouter, useSegments } from 'expo-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { NotificationPrompt } from '@/components/NotificationPrompt'
import { FloatingNav, type NavKey } from '@/components/FloatingNav'
import { useAccount } from '@/state/account-context'
import { CareTasksProvider } from '@/state/care-tasks-context'
import { CircleProvider } from '@/state/circle-context'
import { CircleNotesProvider, useNotes } from '@/state/circle-notes-context'
import { TabChromeContext } from '@/state/tab-chrome'
import { CareTab } from '@/tabs/CareTab'
import { ExploreTab } from '@/tabs/ExploreTab'
import { MuralTab } from '@/tabs/MuralTab'
import { useColors, useReduceMotion } from '@/theme/theme-context'

const ORDER: NavKey[] = ['explore', 'care', 'mural']

/** Duração do deslize entre abas (a mesma das telas empilhadas). */
const SLIDE_MS = 190

function navKeyOf(routeName: string): NavKey {
  return routeName === 'care' ? 'care' : routeName === 'mural' ? 'mural' : 'explore'
}

/** Lado de onde a aba nova entra: 1 = vem da direita, -1 = vem da esquerda. */
type Direction = 1 | -1

/** Dito por quem troca de aba (barra, arrasto) logo antes de navegar; sem ele, vale a posição na barra. */
let requestedDirection: Direction | null = null

/** Troca de aba: a rota só muda de lugar (as telas ficam montadas); `replace` mantém a pilha com uma só entrada. */
function goToTab(router: ReturnType<typeof useRouter>, key: NavKey, dir: Direction) {
  requestedDirection = dir
  router.replace(`/${key}` as never)
}

/**
 * Permite trocar de aba arrastando a tela para o lado (Explorar, Cuidados e, quando há círculo,
 * Mural), em ciclo: da última aba se vai para a primeira e vice-versa. O gesto só "ativa" com movimento horizontal claro e desiste se o dedo andar na vertical
 * (rolagem da página). Listas horizontais internas (círculos, cartões de saúde) rolam por conta
 * própria e têm prioridade.
 */
function SwipeBetweenTabs({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const router = useRouter()
  const segments = useSegments()
  const current = navKeyOf(segments[segments.length - 1] ?? '')

  const go = (key: NavKey, dir: Direction) => goToTab(router, key, dir)

  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-30, 30])
    .failOffsetY([-20, 20])
    .onEnd((e) => {
      const far = Math.abs(e.translationX) > 80 || Math.abs(e.velocityX) > 800
      if (!far) return
      const at = ORDER.indexOf(current)
      // Arrastar para a esquerda leva à aba da direita e vice-versa. As pontas se ligam: depois da
      // última vem a primeira, e antes da primeira vem a última.
      if (at < 0) return
      const step = e.translationX < 0 ? 1 : -1
      runOnJS(go)(ORDER[(at + step + ORDER.length) % ORDER.length], step)
    })

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GestureDetector gesture={pan}>
        <View style={{ flex: 1 }}>{children}</View>
      </GestureDetector>
    </GestureHandlerRootView>
  )
}

/**
 * Uma das telas das abas. Ela fica SEMPRE montada: a que entra desliza da lateral e a que sai desliza para
 * o lado oposto, as duas visíveis durante o movimento; as outras ficam fora da tela. O movimento é calculado
 * na thread de interface (Reanimated), então não depende do JavaScript, que pode estar ocupado.
 */
function TabScene({
  index,
  width,
  from,
  to,
  dir,
  progress,
  active,
  children,
}: {
  index: number
  width: number
  from: SharedValue<number>
  to: SharedValue<number>
  dir: SharedValue<number>
  progress: SharedValue<number>
  active: boolean
  children: ReactNode
}) {
  const colors = useColors()
  const style = useAnimatedStyle(() => {
    let x = width * 3 // fora da tela
    if (to.value === index) x = (1 - progress.value) * dir.value * width
    else if (from.value === index && progress.value < 1) x = -progress.value * dir.value * width
    return { transform: [{ translateX: x }] }
  })
  return (
    <Animated.View
      pointerEvents={active ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.page }, style]}
    >
      {children}
    </Animated.View>
  )
}

/** As três abas montadas ao mesmo tempo, com o deslize entre elas. */
function TabsHost({ current }: { current: NavKey }) {
  const { width } = useWindowDimensions()
  const reduceMotion = useReduceMotion()
  const index = ORDER.indexOf(current)
  const from = useSharedValue(index)
  const to = useSharedValue(index)
  const dir = useSharedValue(1)
  const progress = useSharedValue(1)
  const previous = useRef(index)

  useEffect(() => {
    if (previous.current === index) return
    const side: Direction = requestedDirection ?? (index > previous.current ? 1 : -1)
    requestedDirection = null
    from.value = previous.current
    to.value = index
    dir.value = side
    previous.current = index
    if (reduceMotion) {
      progress.value = 1
    } else {
      progress.value = 0
      progress.value = withTiming(1, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) })
    }
  }, [index, reduceMotion, from, to, dir, progress])

  const screens = [<ExploreTab key="explore" />, <CareTab key="care" />, <MuralTab key="mural" />]
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      {screens.map((screen, i) => (
        <TabScene
          key={ORDER[i]}
          index={i}
          width={width}
          from={from}
          to={to}
          dir={dir}
          progress={progress}
          active={i === index}
        >
          {screen}
        </TabScene>
      ))}
    </View>
  )
}

/**
 * Explorar, Cuidados e Mural: as três telas ficam montadas, então trocar entre elas não recarrega nada
 * nem trava o aplicativo. A FloatingNav é a barra de abas e é desenhada uma vez aqui, então ela persiste
 * enquanto as telas mudam e a seleção anima. Os providers do círculo, das tarefas e do mural envolvem todas
 * as abas para que dividam um só estado ao vivo.
 *
 * O Mural está sempre na barra; sem círculo, a própria tela dele avisa e leva ao Cuidados.
 */
function TabsContent() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const segments = useSegments()
  const { unreadTotal } = useNotes()
  // Uma tela (o Mural com uma conversa aberta) pode pedir para esconder a barra e o arrasto.
  const [chromeHidden, setChromeHidden] = useState(false)
  const current = navKeyOf(segments[segments.length - 1] ?? '')

  return (
    <TabChromeContext.Provider value={setChromeHidden}>
      <SwipeBetweenTabs enabled={!chromeHidden}>
        {/* As rotas das abas não desenham nada (ver src/tabs); o Slot só mantém a navegação por URL. */}
        <Slot />
        <TabsHost current={current} />
        <FloatingNav
          hidden={chromeHidden}
          active={current}
          onPress={(key) => {
            const from = ORDER.indexOf(current)
            const to = ORDER.indexOf(key)
            if (to !== from) goToTab(router, key, to > from ? 1 : -1)
          }}
          bottomInset={insets.bottom}
          items={ORDER}
          badges={{ mural: unreadTotal }}
        />
      </SwipeBetweenTabs>
      <NotificationPrompt />
    </TabChromeContext.Provider>
  )
}

export default function TabsLayout() {
  const { account } = useAccount()

  return (
    <CircleProvider account={account}>
      <CareTasksProvider>
        <CircleNotesProvider>
          <TabsContent />
        </CircleNotesProvider>
      </CareTasksProvider>
    </CircleProvider>
  )
}
