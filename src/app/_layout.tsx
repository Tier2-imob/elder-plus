import '@/services/safe-console'
import { useFonts } from 'expo-font'
import { Stack, useRouter, useSegments } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'

import { AccountProvider, useAccount } from '@/state/account-context'
import { EmergencyContactsProvider } from '@/state/emergency-contacts-context'
import { TaskCategoriesProvider } from '@/state/task-categories-context'
import { NotificationsProvider } from '@/state/notifications-context'
import { EmergencyTriggerProvider } from '@/state/emergency-trigger'
import { ThemeProvider, useColors, useReduceMotion, useTheme } from '@/theme/theme-context'
import { startCrashReporting } from '@/services/crash-reporting'
import '../../global.css'

SplashScreen.preventAutoHideAsync()
startCrashReporting()

const AUTH_ROUTES = ['index', 'login', 'signup', 'forgot-password'] as const
/** Textos legais: abrem com ou sem login, sem redirecionar. */
const PUBLIC_ROUTES = ['terms', 'privacy'] as const

/**
 * Builds de produção (EXPO_PUBLIC_BLOCK_CAPTURE=true no ambiente production do EAS): bloqueia
 * capturas e gravações de tela e esconde o conteúdo na lista de apps recentes (FLAG_SECURE no
 * Android). Em desenvolvimento e prévia fica liberado, para testar e tirar prints.
 */
function useBlockScreenCapture() {
  useEffect(() => {
    if (process.env.EXPO_PUBLIC_BLOCK_CAPTURE !== 'true') return
    let release: (() => void) | undefined
    let cancelled = false
    void import('expo-screen-capture')
      .then(async (ScreenCapture) => {
        await ScreenCapture.preventScreenCaptureAsync('privacy')
        if (cancelled) await ScreenCapture.allowScreenCaptureAsync('privacy')
        else release = () => void ScreenCapture.allowScreenCaptureAsync('privacy')
      })
      .catch((e) => console.warn('screen capture block failed', e))
    return () => {
      cancelled = true
      release?.()
    }
  }, [])
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { account, loading } = useAccount()
  useBlockScreenCapture()
  const segments = useSegments()
  const router = useRouter()

  // Hide the native splash only once BOTH fonts and the auth/profile state are resolved,
  // so the user never sees an unstyled or pre-auth frame (AC-1).
  useEffect(() => {
    if (fontsReady && !loading) SplashScreen.hideAsync()
  }, [fontsReady, loading])

  // Single source of truth for auth-state navigation. The signup/login wrappers never call
  // router.replace to a protected route; they only set their local submitting/errorMessage.
  useEffect(() => {
    if (!fontsReady || loading) return
    const current = segments[0] ?? 'index'
    if ((PUBLIC_ROUTES as readonly string[]).includes(current)) return
    const inAuthRoute = (AUTH_ROUTES as readonly string[]).includes(current)
    // signed out on a protected route → back to the role picker/login entry
    if (!account && !inAuthRoute) {
      router.replace('/')
      return
    }
    // signed in while sitting on an auth route (index/login/signup) → into the app.
    if (account && inAuthRoute) router.replace('/explore')
  }, [account, loading, fontsReady, segments, router])

  const colors = useColors()
  // Movimento sutil (curto e sem efeitos chamativos). Quem ligou "remover animações" no Android
  // (ou "reduzir movimento") vê só trocas instantâneas.
  const reduceMotion = useReduceMotion()
  const push = reduceMotion ? 'none' : 'slide_from_right'
  const fade = reduceMotion ? 'none' : 'fade'
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.page },
        animation: push,
        animationDuration: 190,
      }}
    >
      <Stack.Screen name="index" options={{ animation: fade }} />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="terms" />
      <Stack.Screen name="privacy" />
      <Stack.Screen name="(tabs)" options={{ animation: fade }} />
      <Stack.Screen name="account" />
      <Stack.Screen name="account-profiles" />
      <Stack.Screen name="account-categories" />
      <Stack.Screen name="account-emergency" />
      <Stack.Screen name="account-notifications" />
    </Stack>
  )
}

/** Ícones da barra de status: escuros sobre o tema claro, claros sobre o escuro de alto contraste. */
function ThemedStatusBar() {
  const { contrast } = useTheme()
  return <StatusBar style={contrast ? 'light' : 'dark'} />
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'HankenGrotesk-Regular':   require('@/assets/fonts/HankenGrotesk-Regular.ttf'),
    'HankenGrotesk-SemiBold':  require('@/assets/fonts/HankenGrotesk-SemiBold.ttf'),
    'HankenGrotesk-Bold':      require('@/assets/fonts/HankenGrotesk-Bold.ttf'),
    'HankenGrotesk-ExtraBold': require('@/assets/fonts/HankenGrotesk-ExtraBold.ttf'),
  })

  return (
    <ThemeProvider>
      <ThemedStatusBar />
      <AccountProvider>
        <TaskCategoriesProvider>
          <EmergencyContactsProvider>
            <EmergencyTriggerProvider>
              <NotificationsProvider>
                <RootNavigator fontsReady={!!(fontsLoaded || fontError)} />
              </NotificationsProvider>
            </EmergencyTriggerProvider>
          </EmergencyContactsProvider>
        </TaskCategoriesProvider>
      </AccountProvider>
    </ThemeProvider>
  )
}
