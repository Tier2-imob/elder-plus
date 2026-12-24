/**
 * Registro do token deste aparelho, sem dependência do Firebase nem do Expo (testável no Node).
 *
 * Só grava se o token for novo nesta sessão. Isso é o que impede um laço: no Android, PEDIR o token
 * (getDevicePushTokenAsync) também dispara o aviso de "token novo" (addPushTokenListener), e esse aviso
 * pede o registro de novo. Sem esta trava o app gravava o mesmo token ~45 vezes por segundo.
 */
export type DeviceRegistrarDeps = {
  /** Pede o token ao sistema (pode disparar o aviso de "token novo"). */
  getToken: () => Promise<string | undefined>
  /** Grava o aparelho na conta. */
  save: (uid: string, token: string) => Promise<void>
}

export type DeviceRegistrar = {
  /** `knownToken` vem do aviso de troca de token; sem ele, o token é pedido ao sistema. */
  register: (uid: string, knownToken?: string) => Promise<'ok' | 'unsupported'>
  /** Esquece o último registro (ao sair da conta), para o próximo login gravar de novo. */
  forget: () => void
}

export function createDeviceRegistrar(deps: DeviceRegistrarDeps): DeviceRegistrar {
  let last: string | null = null
  return {
    async register(uid, knownToken) {
      const token = knownToken ?? (await deps.getToken())
      if (typeof token !== 'string' || !token) return 'unsupported'
      const key = `${uid}:${token}`
      if (last === key) return 'ok'
      // Marcado ANTES de gravar: um pedido que chegue durante a gravação já vê o token como registrado.
      last = key
      try {
        await deps.save(uid, token)
      } catch (e) {
        // Falhou: deixa tentar de novo na próxima vez.
        if (last === key) last = null
        throw e
      }
      return 'ok'
    },
    forget() {
      last = null
    },
  }
}
