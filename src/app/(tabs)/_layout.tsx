import { Tabs, useRouter, useSegments } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Dimensions, Easing, View, type Animated } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import { runOnJS, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { NotificationPrompt } from '@/components/NotificationPrompt'
import { FloatingNav, type NavKey } from '@/components/FloatingNav'
import { useAccount } from '@/state/account-context'
import { CareTasksProvider } from '@/state/care-tasks-context'
import { CircleProvider } from '@/state/circle-context'
import { CircleNotesProvider, useNotes } from '@/state/circle-notes-context'
import { TabChromeContext } from '@/state/tab-chrome'

/**
 * Troca de aba deslizando de lado, como a entrada das telas de "Minha conta": a aba nova entra pelo lado
 * em que ela está na barra e a atual sai para o lado oposto (250 ms, desacelerando).
 */
const SLIDE_TRANSITION = {
  transitionSpec: { animation: 'timing', config: { duration: 250, easing: Easing.out(Easing.cubic) } },
  sceneStyleInterpolator: ({ current }: { current: { progress: Animated.AnimatedInterpolation<number> | Animated.Value } }) => {
    const width = Dimensions.get('window').width
    return {
      sceneStyle: {
        transform: [{ translateX: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [-width, 0, width] }) }],
      },
    }
  },
} as const

function navKeyOf(routeName: string): NavKey {
  return routeName === 'care' ? 'care' : routeName === 'mural' ? 'mural' : 'explore'
}

/**
 * Permite trocar de aba arrastando a tela para o lado (Explorar, Cuidados e, quando há círculo,
 * Mural), em ciclo: da última aba se vai para a primeira e vice-versa. O gesto só "ativa" com movimento horizontal claro e desiste se o dedo andar na vertical
 * (rolagem da página). Listas horizontais internas (círculos, cartões de saúde) rolam por conta
 * própria e têm prioridade.
 */
function SwipeBetweenTabs({ order, enabled, children }: { order: NavKey[]; enabled: boolean; children: ReactNode }) {
  const router = useRouter()
  const segments = useSegments()
  const current = navKeyOf(segments[segments.length - 1] ?? '')

  const go = (key: NavKey) => router.navigate(`/${key}` as never)

  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-30, 30])
    .failOffsetY([-20, 20])
    .onEnd((e) => {
      const far = Math.abs(e.translationX) > 80 || Math.abs(e.velocityX) > 800
      if (!far) return
      const at = order.indexOf(current)
      // Arrastar para a esquerda leva à aba da direita e vice-versa. As pontas se ligam: depois da
      // última vem a primeira, e antes da primeira vem a última.
      if (at < 0 || order.length < 2) return
      const step = e.translationX < 0 ? 1 : -1
      runOnJS(go)(order[(at + step + order.length) % order.length])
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
 * Explorar, Cuidados e Mural como abas: todas ficam montadas depois de visitadas, então trocar entre elas
 * é instantâneo e nunca recarrega. A FloatingNav é a barra de abas e é desenhada uma vez aqui (não por
 * cada tela), então ela persiste enquanto as telas mudam e a seleção anima. Os providers do círculo, das
 * tarefas e do mural envolvem todas as abas para que dividam um só estado ao vivo.
 *
 * O Mural está sempre na barra; sem círculo, a própria tela dele avisa e leva ao Cuidados.
 */
function TabsContent() {
  const insets = useSafeAreaInsets()
  const { unreadTotal } = useNotes()
  // Uma tela (o Mural com uma conversa aberta) pode pedir para esconder a barra e o arrasto.
  const [chromeHidden, setChromeHidden] = useState(false)
  const order: NavKey[] = ['explore', 'care', 'mural']
  // Troca de aba deslizando de lado; sem animação para quem pediu menos movimento.
  const reduceMotion = useReducedMotion()

  return (
    <TabChromeContext.Provider value={setChromeHidden}>
    <SwipeBetweenTabs order={order} enabled={!chromeHidden}>
      <Tabs
        // lazy: false monta as três abas de uma vez; assim nenhuma tela pesada renderiza pela primeira vez
        // no meio da animação (era isso que derrubava os quadros ao trocar de aba pela primeira vez).
        screenOptions={{ headerShown: false, lazy: false, animation: reduceMotion ? 'none' : 'shift', ...(reduceMotion ? {} : SLIDE_TRANSITION) }}
        tabBar={({ state, navigation }) => (
          <FloatingNav
            hidden={chromeHidden}
            active={navKeyOf(state.routes[state.index].name)}
            onPress={(key) => navigation.navigate(key)}
            bottomInset={insets.bottom}
            items={order}
            badges={{ mural: unreadTotal }}
          />
        )}
      >
        <Tabs.Screen name="explore" />
        <Tabs.Screen name="care" />
        <Tabs.Screen name="mural" />
      </Tabs>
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
