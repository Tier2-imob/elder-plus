import { TurboModuleRegistry } from 'react-native'

/**
 * Relatório de erros e travamentos (Firebase Crashlytics), só nas builds de release.
 *
 * Os travamentos nativos são capturados pelo SDK nativo sozinho, desde a abertura do app. Os erros de
 * JavaScript não tratados (e as promessas rejeitadas sem tratamento) passam a ser registrados quando o
 * Crashlytics é iniciado aqui, com a pilha do JavaScript.
 *
 * Mantemos o padrão da biblioteca de repassar o erro ao tratamento normal do React Native: a outra
 * opção ("chaining" desligado) faria o app FECHAR também em erros não fatais. O custo é que um erro fatal
 * pode aparecer duas vezes no painel (o do JavaScript e o travamento nativo que vem em seguida).
 *
 * Privacidade: não identificamos a pessoa (sem setUserId) e não mandamos registros (log) do app. O
 * relatório leva o que o Crashlytics coleta por padrão: modelo e sistema do aparelho, versão do app,
 * a pilha do erro e um identificador aleatório da instalação. Ver a Política de Privacidade.
 */
let started = false

export function startCrashReporting(): void {
  if (started) return
  started = true
  // Em desenvolvimento o erro aparece na tela; e o Crashlytics nem coleta em builds de debug.
  if (__DEV__) return
  // Build sem os módulos nativos do RN Firebase (sem google-services.json): não há o que iniciar.
  if (!TurboModuleRegistry.get('NativeRNFBTurboApp')) return
  void import('@react-native-firebase/crashlytics')
    .then(({ getCrashlytics }) => {
      // Criar a instância instala o registro dos erros de JavaScript não tratados.
      getCrashlytics()
    })
    .catch((e) => console.warn('crashlytics indisponível', e))
}
