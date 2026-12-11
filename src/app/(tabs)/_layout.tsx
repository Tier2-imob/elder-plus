import { Tabs, useRouter, useSegments } from 'expo-router'
import { type ReactNode } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import { runOnJS } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { FloatingNav, type NavKey } from '@/components/FloatingNav'
import { NotesFloatingButton } from '@/components/NotesFloatingButton'
import { useAccount } from '@/state/account-context'
import { CareTasksProvider } from '@/state/care-tasks-context'
import { CircleProvider } from '@/state/circle-context'
import { CircleNotesProvider } from '@/state/circle-notes-context'

function navKeyOf(routeName: string): NavKey {
  return routeName === 'care' ? 'care' : 'explore'
}

/**
 * Permite trocar entre Explorar e Cuidados arrastando a tela para o lado. O gesto só "ativa" com
 * movimento horizontal claro e desiste se o dedo andar na vertical (rolagem da página). Listas
 * horizontais internas (círculos, cartões de saúde) rolam por conta própria e têm prioridade.
 */
function SwipeBetweenTabs({ children }: { children: ReactNode }) {
  const router = useRouter()
  const segments = useSegments()
  const current: NavKey = segments[segments.length - 1] === 'care' ? 'care' : 'explore'

  const go = (key: NavKey) => router.navigate(`/${key}` as never)

  const pan = Gesture.Pan()
    .activeOffsetX([-30, 30])
    .failOffsetY([-20, 20])
    .onEnd((e) => {
      const far = Math.abs(e.translationX) > 80 || Math.abs(e.velocityX) > 800
      if (!far) return
      // Arrastar para a esquerda leva à aba da direita (Cuidados) e vice-versa.
      if (e.translationX < 0 && current === 'explore') runOnJS(go)('care')
      else if (e.translationX > 0 && current === 'care') runOnJS(go)('explore')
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
 * Explorar and Cuidados as tabs: both stay mounted once visited, so switching between them is
 * instant and never refetches. The FloatingNav is the tab bar and is drawn once here (not by each
 * screen), so it persists while the screens change and its selection animates. The circle and tasks
 * providers wrap both so they share one live state.
 */
export default function TabsLayout() {
  const { account } = useAccount()
  const insets = useSafeAreaInsets()

  return (
    <CircleProvider account={account}>
      <CareTasksProvider>
        <CircleNotesProvider>
        <SwipeBetweenTabs>
        <Tabs
          screenOptions={{ headerShown: false }}
          tabBar={({ state, navigation }) => (
            <FloatingNav
              active={navKeyOf(state.routes[state.index].name)}
              onPress={(key) => navigation.navigate(key)}
              bottomInset={insets.bottom}
            />
          )}
        >
          <Tabs.Screen name="explore" />
          <Tabs.Screen name="care" />
        </Tabs>
        </SwipeBetweenTabs>
        <NotesFloatingButton />
        </CircleNotesProvider>
      </CareTasksProvider>
    </CircleProvider>
  )
}
