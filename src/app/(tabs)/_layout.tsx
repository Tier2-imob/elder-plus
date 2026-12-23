import { Stack, useRouter, useSegments } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import { runOnJS } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { NotificationPrompt } from '@/components/NotificationPrompt'
import { FloatingNav, type NavKey } from '@/components/FloatingNav'
import { useAccount } from '@/state/account-context'
import { CareTasksProvider } from '@/state/care-tasks-context'
import { CircleProvider } from '@/state/circle-context'
import { CircleNotesProvider, useNotes } from '@/state/circle-notes-context'
import { TabChromeContext } from '@/state/tab-chrome'
import { useColors, useReduceMotion } from '@/theme/theme-context'

/** Lado de onde a aba nova entra: 'next' (vinda da direita) ou 'prev' (vinda da esquerda). */
type Direction = 'next' | 'prev'

/** A navegação da pilha das abas (guardada pelo `screenListeners` do Stack), para limpar o histórico. */
type TabsNav = { getState: () => { routes: { key: string }[] }; dispatch: (action: never) => void }
let tabsNav: TabsNav | null = null

/** Deixa só a tela de cima na pilha, sem animação: a rota visível continua a mesma (mesma `key`), nada remonta. */
function trimTabsHistory() {
  const nav = tabsNav
  if (!nav) return
  const { routes } = nav.getState()
  if (routes.length <= 1) return
  // Mesma ação que `CommonActions.reset` produz.
  nav.dispatch({ type: 'RESET', payload: { index: 0, routes: [routes[routes.length - 1]] } } as never)
}

/**
 * Troca de aba: a aba nova é EMPILHADA (como "Minha conta"), então a tela antiga continua montada e visível
 * durante a animação. Com `replace`, a antiga era desmontada na hora e deslizava em branco. Terminada a
 * animação, o histórico é limpo (sem animação) para a pilha não crescer a cada troca.
 */
function goToTab(router: ReturnType<typeof useRouter>, key: NavKey, dir: Direction) {
  router.push({ pathname: `/${key}`, params: { dir } } as never)
  setTimeout(trimTabsHistory, 450)
}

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

  const go = (key: NavKey, dir: Direction) => goToTab(router, key, dir)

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
      runOnJS(go)(order[(at + step + order.length) % order.length], step === 1 ? 'next' : 'prev')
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
 * Explorar, Cuidados e Mural numa pilha nativa (a animação é a mesma de "Minha conta", feita pelo sistema,
 * por isso fluida). A FloatingNav é a barra de abas e é desenhada uma vez aqui (não por
 * cada tela), então ela persiste enquanto as telas mudam e a seleção anima. Os providers do círculo, das
 * tarefas e do mural envolvem todas as abas para que dividam um só estado ao vivo.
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
  const order: NavKey[] = ['explore', 'care', 'mural']
  // Mesma animação nativa de "Minha conta" (deslizar de lado, 190 ms); sem movimento para quem pediu menos.
  const reduceMotion = useReduceMotion()
  const colors = useColors()
  const sideOptions = ({ route }: { route: { params?: object } }) => ({
    animation: reduceMotion ? ('none' as const) : (route.params as { dir?: string } | undefined)?.dir === 'prev' ? ('slide_from_left' as const) : ('slide_from_right' as const),
  })

  return (
    <TabChromeContext.Provider value={setChromeHidden}>
      <SwipeBetweenTabs order={order} enabled={!chromeHidden}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.page },
            animation: reduceMotion ? 'none' : 'slide_from_right',
            animationDuration: 190,
          }}
          screenListeners={({ navigation }) => {
            tabsNav = navigation as unknown as TabsNav
            // Terminada a entrada de uma aba, as de baixo saem da pilha (sem animação).
            return { transitionEnd: (e) => { if (!(e.data as { closing?: boolean } | undefined)?.closing) trimTabsHistory() } }
          }}
        >
          <Stack.Screen name="explore" options={sideOptions} />
          <Stack.Screen name="care" options={sideOptions} />
          <Stack.Screen name="mural" options={sideOptions} />
        </Stack>
        <FloatingNav
          hidden={chromeHidden}
          active={navKeyOf(segments[segments.length - 1] ?? '')}
          onPress={(key) => {
            const from = order.indexOf(navKeyOf(segments[segments.length - 1] ?? ''))
            const to = order.indexOf(key)
            if (to !== from) goToTab(router, key, to > from ? 'next' : 'prev')
          }}
          bottomInset={insets.bottom}
          items={order}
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
