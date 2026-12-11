import { requireOptionalNativeModule } from 'expo'
import { PermissionsAndroid, Platform } from 'react-native'

type DirectCallNative = { call(number: string): Promise<void> }

// Só existe no Android e só em builds feitos depois que este módulo entrou no projeto: em qualquer
// outro caso o módulo vem nulo e `callDirectly` responde 'unavailable'.
const native = Platform.OS === 'android' ? requireOptionalNativeModule<DirectCallNative>('DirectCall') : null

/**
 * 'started': a ligação foi iniciada, sem discador e sem confirmação.
 * 'denied': o usuário não deu a permissão de ligar.
 * 'unavailable': este aparelho ou este build não tem a ligação direta (iOS, ou build antigo).
 */
export type DirectCallResult = 'started' | 'denied' | 'unavailable'

/** Liga direto para o número (só dígitos, com ou sem +). Pede a permissão de ligar na primeira vez. */
export async function callDirectly(number: string): Promise<DirectCallResult> {
  if (!native) return 'unavailable'
  const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CALL_PHONE, {
    title: 'Ligar em emergência',
    message: 'O Elder+ precisa da permissão de ligar para chamar seu contato de emergência sem abrir o discador.',
    buttonPositive: 'Permitir',
    buttonNegative: 'Agora não',
  })
  if (answer !== PermissionsAndroid.RESULTS.GRANTED) return 'denied'
  await native.call(number)
  return 'started'
}
