import { requireOptionalNativeModule } from 'expo'
import { PermissionsAndroid, Platform } from 'react-native'

type DirectCallNative = {
  call(number: string): Promise<void>
  callAndWait(number: string): Promise<number>
}

// Só existe no Android e só em builds feitos depois que este módulo entrou no projeto: em qualquer
// outro caso o módulo vem nulo e as funções respondem 'unavailable'.
const native = Platform.OS === 'android' ? requireOptionalNativeModule<DirectCallNative>('DirectCall') : null

/**
 * 'started': a ligação foi iniciada, sem discador e sem confirmação.
 * 'denied': o usuário não deu a permissão de ligar.
 * 'unavailable': este aparelho ou este build não tem a ligação direta (iOS, ou build antigo).
 */
export type DirectCallResult = 'started' | 'denied' | 'unavailable'

async function askCallPermission(): Promise<boolean> {
  const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CALL_PHONE, {
    title: 'Ligar em emergência',
    message: 'O Elder+ precisa da permissão de ligar para chamar seu contato de emergência sem abrir o discador.',
    buttonPositive: 'Permitir',
    buttonNegative: 'Agora não',
  })
  return answer === PermissionsAndroid.RESULTS.GRANTED
}

/** Liga direto para o número (só dígitos, com ou sem +). Pede a permissão de ligar na primeira vez. */
export async function callDirectly(number: string): Promise<DirectCallResult> {
  if (!native) return 'unavailable'
  if (!(await askCallPermission())) return 'denied'
  await native.call(number)
  return 'started'
}

/**
 * Resultado de `callAndWait`: 'ended' traz a duração da ligação em segundos; 'unknown' quer dizer que
 * a ligação foi feita mas não dá para saber quando termina (sem a permissão de ler o estado do telefone).
 */
export type CallOutcome =
  | { status: 'denied' }
  | { status: 'unavailable' }
  | { status: 'unknown' }
  | { status: 'ended'; seconds: number }

/** Liga direto e só responde quando a ligação termina. Pede as permissões na primeira vez. */
export async function callAndWait(number: string): Promise<CallOutcome> {
  if (!native) return { status: 'unavailable' }
  if (!(await askCallPermission())) return { status: 'denied' }
  // Sem esta permissão a ligação sai, mas não sabemos quando acaba (não dá para encadear contatos).
  await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE, {
    title: 'Acompanhar a ligação de emergência',
    message: 'Para chamar o próximo contato quando o primeiro não atender, o Elder+ precisa saber quando a ligação termina.',
    buttonPositive: 'Permitir',
    buttonNegative: 'Agora não',
  })
  const seconds = await native.callAndWait(number)
  return seconds < 0 ? { status: 'unknown' } : { status: 'ended', seconds }
}
