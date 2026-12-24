import assert from 'node:assert/strict'
import test from 'node:test'

import { createDeviceRegistrar } from '../../src/services/notifications/device-registration.ts'

/**
 * Simula o Android: pedir o token dispara o aviso de "token novo", que pede o registro de novo (o laço
 * que gravava ~45x/s). O registro tem de gravar uma vez só.
 */
function androidLike(token = 'tok-1') {
  const saved = []
  let registrar
  const pending = []
  registrar = createDeviceRegistrar({
    getToken: async () => {
      // Como a biblioteca: entrega o token e avisa "token novo" (o app reage registrando de novo).
      pending.push(Promise.resolve().then(() => registrar.register('bia', token)))
      return token
    },
    save: async (uid, t) => {
      saved.push(`${uid}:${t}`)
    },
  })
  const settle = async () => {
    // Deixa os avisos encadeados rodarem até acabar (um laço nunca acabaria: limita as rodadas).
    for (let i = 0; i < 50 && pending.length; i++) await pending.shift()
    return pending.length
  }
  return { registrar, saved, settle }
}

test('pedir o token dispara o aviso de token novo, mas grava uma vez só (sem laço)', async () => {
  const { registrar, saved, settle } = androidLike()
  assert.equal(await registrar.register('bia'), 'ok')
  assert.equal(await settle(), 0)
  assert.deepEqual(saved, ['bia:tok-1'])
})

test('o aviso com o mesmo token não grava de novo', async () => {
  const { registrar, saved } = androidLike()
  await registrar.register('bia', 'tok-1')
  await registrar.register('bia', 'tok-1')
  await registrar.register('bia', 'tok-1')
  assert.deepEqual(saved, ['bia:tok-1'])
})

test('token trocado pelo FCM grava o novo', async () => {
  const { registrar, saved } = androidLike()
  await registrar.register('bia', 'tok-1')
  await registrar.register('bia', 'tok-2')
  assert.deepEqual(saved, ['bia:tok-1', 'bia:tok-2'])
})

test('outra conta no mesmo aparelho grava de novo', async () => {
  const { registrar, saved } = androidLike()
  await registrar.register('bia', 'tok-1')
  await registrar.register('ana', 'tok-1')
  assert.deepEqual(saved, ['bia:tok-1', 'ana:tok-1'])
})

test('depois de sair da conta (forget), o próximo login grava de novo', async () => {
  const { registrar, saved } = androidLike()
  await registrar.register('bia', 'tok-1')
  registrar.forget()
  await registrar.register('bia', 'tok-1')
  assert.deepEqual(saved, ['bia:tok-1', 'bia:tok-1'])
})

test('gravação que falhou pode ser tentada de novo', async () => {
  let fail = true
  const saved = []
  const registrar = createDeviceRegistrar({
    getToken: async () => 'tok-1',
    save: async (uid, t) => {
      if (fail) throw new Error('offline')
      saved.push(`${uid}:${t}`)
    },
  })
  await assert.rejects(registrar.register('bia'))
  fail = false
  assert.equal(await registrar.register('bia'), 'ok')
  assert.deepEqual(saved, ['bia:tok-1'])
})

test('pedidos simultâneos (pedido + aviso) gravam uma vez só', async () => {
  const saved = []
  const releases = []
  const registrar = createDeviceRegistrar({
    getToken: async () => 'tok-1',
    save: (uid, t) => new Promise((r) => { saved.push(`${uid}:${t}`); releases.push(r) }),
  })
  const a = registrar.register('bia')
  const b = registrar.register('bia', 'tok-1')
  await new Promise((r) => setTimeout(r, 0))
  releases.forEach((r) => r())
  await Promise.all([a, b])
  assert.deepEqual(saved, ['bia:tok-1'])
})

test('sem token (build sem FCM): indisponível, sem gravar', async () => {
  const saved = []
  const registrar = createDeviceRegistrar({ getToken: async () => undefined, save: async () => saved.push('x') })
  assert.equal(await registrar.register('bia'), 'unsupported')
  assert.deepEqual(saved, [])
})
