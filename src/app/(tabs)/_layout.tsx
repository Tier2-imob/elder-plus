import { Tabs, useRouter, useSegments } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import { runOnJS } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { FloatingNav, type NavKey } from '@/components/FloatingNav'
import { useAccount } from '@/state/account-context'
import { CareTasksProvider } from '@/state/care-tasks-context'
import { CircleProvider, useCircle } from '@/state/circle-context'
import { readCache, writeCache } from '@/services/local-cache'
import { CircleNotesProvider, useNotes } from '@/state/circle-notes-context'
import { TabChromeContext } from '@/state/tab-chrome'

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
 * O Mural só existe para quem tem círculo ativo: sem círculo, a aba some da barra e da rota.
 */
function TabsContent() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const segments = useSegments()
  const { account } = useAccount()
  const { circles, circleLoading } = useCircle()
  // Os círculos chegam do servidor um pouco depois da abertura. Para a aba Mural já nascer no lugar certo
  // (sem aparecer depois), guardamos no aparelho se o usuário tinha círculos da última vez.
  const cacheKey = account?.uid ? `hasMural:${account.uid}` : null
  const [cachedHasMural, setCachedHasMural] = useState<boolean | null>(null)
  const loaded = !circleLoading
  const realHasMural = circles.length > 0
  const hasMural = loaded ? realHasMural : (cachedHasMural ?? false)
  // Até saber (pelo servidor ou pelo aparelho) a barra fica escondida, em vez de aparecer e mudar.
  const navReady = loaded || cachedHasMural !== null

  useEffect(() => {
    if (!cacheKey) return
    let active = true
    readCache<boolean>(cacheKey).then((saved) => {
      if (active) setCachedHasMural(saved)
    })
    return () => {
      active = false
    }
  }, [cacheKey])
  useEffect(() => {
    if (cacheKey && loaded) void writeCache(cacheKey, realHasMural)
  }, [cacheKey, loaded, realHasMural])

  const { unreadTotal } = useNotes()
  // Uma tela (o Mural com uma conversa aberta) pode pedir para esconder a barra e o arrasto.
  const [chromeHidden, setChromeHidden] = useState(false)
  const order: NavKey[] = hasMural ? ['explore', 'care', 'mural'] : ['explore', 'care']
  const onMural = segments[segments.length - 1] === 'mural'

  // Se o círculo some (ou fica sem acesso) com o mural aberto, volta para o Explorar.
  useEffect(() => {
    if (onMural && loaded && !realHasMural) router.navigate('/explore')
  }, [onMural, loaded, realHasMural, router])

  return (
    <TabChromeContext.Provider value={setChromeHidden}>
    <SwipeBetweenTabs order={order} enabled={!chromeHidden}>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={({ state, navigation }) => (
          <FloatingNav
            hidden={chromeHidden || !navReady}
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
        <Tabs.Screen name="mural" options={{ href: hasMural ? undefined : null }} />
      </Tabs>
    </SwipeBetweenTabs>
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
