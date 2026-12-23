import { Slot, useRouter, useSegments } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { runOnJS, useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { NotificationPrompt } from '@/components/NotificationPrompt'
import { FloatingNav, type NavKey } from '@/components/FloatingNav'
import { startTabSwitch, useTabSwitch, type TabSwitch } from '@/components/tab-switch'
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

function navKeyOf(routeName: string): NavKey {
  return routeName === 'care' ? 'care' : routeName === 'mural' ? 'mural' : 'explore'
}

/**
 * As telas das abas, criadas uma vez só. Como o elemento é sempre o mesmo, o React não redesenha as três
 * telas a cada troca de aba (nem quando a barra muda): cada uma só se redesenha pelos próprios dados.
 */
const SCREENS = [<ExploreTab key="explore" />, <CareTab key="care" />, <MuralTab key="mural" />]

/**
 * Permite trocar de aba arrastando a tela para o lado (Explorar, Cuidados e Mural), em ciclo: da última aba
 * se vai para a primeira e vice-versa. O gesto só "ativa" com movimento horizontal claro e desiste se o dedo
 * andar na vertical (rolagem da página). Listas horizontais internas (círculos, cartões de saúde) rolam por
 * conta própria e têm prioridade. A troca começa na thread de interface, como na barra.
 */
function SwipeBetweenTabs({
  enabled,
  switcher,
  animate,
  onCommit,
  children,
}: {
  enabled: boolean
  switcher: TabSwitch
  animate: boolean
  onCommit: (key: NavKey) => void
  children: ReactNode
}) {
  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-30, 30])
    .failOffsetY([-20, 20])
    .onEnd((e) => {
      const far = Math.abs(e.translationX) > 80 || Math.abs(e.velocityX) > 800
      if (!far) return
      // Arrastar para a esquerda leva à aba da direita e vice-versa; as pontas se ligam.
      const step = e.translationX < 0 ? 1 : -1
      const target = (switcher.to.value + step + ORDER.length) % ORDER.length
      if (startTabSwitch(switcher, target, step, animate)) runOnJS(onCommit)(ORDER[target])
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
 * o lado oposto, as duas visíveis durante o movimento; as outras ficam fora da tela (e por isso não recebem
 * toques). O movimento é calculado na thread de interface, então não depende do JavaScript.
 */
function TabScene({
  index,
  width,
  switcher,
  active,
  children,
}: {
  index: number
  width: number
  switcher: TabSwitch
  active: boolean
  children: ReactNode
}) {
  const colors = useColors()
  const { from, to, dir, progress } = switcher
  const style = useAnimatedStyle(() => {
    let x = width * 3 // fora da tela
    if (to.value === index) x = (1 - progress.value) * dir.value * width
    else if (from.value === index && progress.value < 1) x = -progress.value * dir.value * width
    return { transform: [{ translateX: x }] }
  })
  return (
    <Animated.View
      // O leitor de tela só enxerga a aba atual.
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.page }, style]}
    >
      {children}
    </Animated.View>
  )
}

/**
 * Explorar, Cuidados e Mural: as três telas ficam montadas, então trocar entre elas não recarrega nada.
 *
 * Quem manda no que aparece é o `switcher` (thread de interface): o toque na barra e o arrasto o mudam na
 * hora, e a tela e o destaque andam mesmo que o JavaScript esteja ocupado. A URL vem depois, só como
 * espelho (`router.replace`). Quando a URL muda por outro caminho (um botão "ir para Cuidados", uma
 * notificação), a troca é feita a partir dela.
 *
 * O Mural está sempre na barra; sem círculo, a própria tela dele avisa e leva ao Cuidados.
 */
function TabsContent() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const segments = useSegments()
  const { width } = useWindowDimensions()
  const { unreadTotal } = useNotes()
  const reduceMotion = useReduceMotion()
  // Uma tela (o Mural com uma conversa aberta) pode pedir para esconder a barra e o arrasto.
  const [chromeHidden, setChromeHidden] = useState(false)
  const current = navKeyOf(segments[segments.length - 1] ?? '')
  const index = ORDER.indexOf(current)
  const switcher = useTabSwitch(index)

  // Rotas pedidas por nós e ainda não refletidas na URL; e a última que pedimos (ou vimos).
  const pending = useRef<NavKey[]>([])
  const route = useRef<NavKey>(current)
  const wanted = useRef<NavKey | null>(null)

  // Vários toques seguidos com o JavaScript ocupado chegam aqui em fila: só o último vira navegação.
  const commit = useCallback(
    (key: NavKey) => {
      const scheduled = wanted.current !== null
      wanted.current = key
      if (scheduled) return
      setTimeout(() => {
        const next = wanted.current
        wanted.current = null
        if (!next || next === route.current) return
        route.current = next
        pending.current.push(next)
        router.replace(`/${next}` as never)
      }, 0)
    },
    [router],
  )

  // Só reage quando a URL muda de fato (não a cada desenho, nem ao ligar/desligar as animações).
  const seen = useRef(current)
  useEffect(() => {
    if (seen.current === current) return
    seen.current = current
    route.current = current
    if (switcher.to.value === index) {
      // A tela já está nesta aba: a URL só alcançou.
      pending.current = []
      return
    }
    // Um passo intermediário de toques nossos: a tela já foi além, nada a fazer.
    if (pending.current.includes(current)) return
    // A URL mudou por fora (link, notificação, botão): a tela segue a URL.
    pending.current = []
    startTabSwitch(switcher, index, index > switcher.to.value ? 1 : -1, !reduceMotion)
  }, [current, index, switcher, reduceMotion])

  return (
    <TabChromeContext.Provider value={setChromeHidden}>
      <SwipeBetweenTabs enabled={!chromeHidden} switcher={switcher} animate={!reduceMotion} onCommit={commit}>
        {/* As rotas das abas não desenham nada (ver src/tabs); o Slot só mantém a navegação por URL. */}
        <Slot />
        <View style={{ flex: 1, overflow: 'hidden' }}>
          {SCREENS.map((screen, i) => (
            <TabScene key={ORDER[i]} index={i} width={width} switcher={switcher} active={i === index}>
              {screen}
            </TabScene>
          ))}
        </View>
        <FloatingNav
          hidden={chromeHidden}
          active={current}
          switcher={switcher}
          onCommit={commit}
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
