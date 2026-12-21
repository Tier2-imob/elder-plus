import type { FirebaseApp } from 'firebase/app'
import { CustomProvider, initializeAppCheck } from 'firebase/app-check'
import { TurboModuleRegistry } from 'react-native'

// App Check: prova ao Firebase que as chamadas vêm do NOSSO aplicativo (assinado e instalado pela
// Play Store), não de um script com a chave de API copiada. O app usa o SDK web do Firebase, que não
// tem o Play Integrity; então o token é obtido pelo módulo nativo (@react-native-firebase/app-check)
// e entregue ao SDK web como provedor personalizado. O SDK web anexa o token a cada pedido do
// Firestore, do Storage e da Autenticação.
//
// Provedor (variável EXPO_PUBLIC_APPCHECK_PROVIDER):
//   playIntegrity (padrão, produção): só aceita o app instalado pela Play Store.
//   debug (desenvolvimento e prévia): usa o token fixo EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN, registrado em
//     Firebase → App Check → Gerenciar tokens de depuração; APKs fora da loja não passam no Play Integrity.
//
// Sem o módulo nativo (build antiga) ou sem google-services.json, o App Check fica desligado e o app
// segue funcionando: enquanto o console estiver em modo de monitoramento, nada é recusado. Sem o
// arquivo, os módulos nativos nem são incluídos na build (react-native.config.js): se fossem, o app
// fecharia ao abrir por falta do app padrão do Firebase.

/** Os tokens do Play Integrity valem cerca de 1 h: pedimos outro com folga, aos 30 min. */
const TOKEN_LIFETIME_MS = 30 * 60 * 1000

type NativeAppCheck = {
  appCheck: unknown
  getToken: (appCheck: never, forceRefresh?: boolean) => Promise<{ token: string }>
}

let nativePromise: Promise<NativeAppCheck> | null = null

/** Configura o provedor nativo uma única vez e devolve o que é preciso para pedir tokens. */
function nativeAppCheck(): Promise<NativeAppCheck> {
  if (!nativePromise) {
    nativePromise = (async () => {
      const { getApp } = await import('@react-native-firebase/app')
      const rn = await import('@react-native-firebase/app-check')
      const provider = new rn.ReactNativeFirebaseAppCheckProvider()
      provider.configure({
        android: {
          provider: process.env.EXPO_PUBLIC_APPCHECK_PROVIDER === 'debug' ? 'debug' : 'playIntegrity',
          debugToken: process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN || undefined,
        },
      })
      const appCheck = rn.initializeAppCheck(getApp(), { provider, isTokenAutoRefreshEnabled: true })
      return { appCheck, getToken: rn.getToken as NativeAppCheck['getToken'] }
    })().catch((e) => {
      nativePromise = null
      throw e
    })
  }
  return nativePromise
}

/**
 * Liga o App Check ao app. Chamado uma vez, logo depois de criar o app do Firebase e antes do
 * primeiro pedido, para o SDK web já ter o provedor quando precisar do token. A parte nativa só é
 * carregada quando o primeiro token é pedido.
 */
export function startAppCheck(app: FirebaseApp): void {
  // Build sem o módulo nativo (sem google-services.json, ou antiga): nem tenta, para o JS do RN Firebase
  // não ser carregado e estourar "Native module ... is not registered".
  if (!TurboModuleRegistry.get('NativeRNFBTurboApp')) return
  initializeAppCheck(app, {
    provider: new CustomProvider({
      getToken: async () => {
        const native = await nativeAppCheck()
        const { token } = await native.getToken(native.appCheck as never)
        return { token, expireTimeMillis: Date.now() + TOKEN_LIFETIME_MS }
      },
    }),
    isTokenAutoRefreshEnabled: true,
  })
}
