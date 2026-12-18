// A cifra em si (AES-256-GCM via @noble/ciphers): formato, ida e volta, adulteração e chave errada.
// A leitura/gravação da chave no Keystore (expo-secure-store) só se verifica no aparelho.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'

import { gcm } from '@noble/ciphers/aes.js'

const key = randomBytes(32)
const seal = (plain, k = key) => {
  const nonce = randomBytes(12)
  const sealed = gcm(k, nonce).encrypt(new TextEncoder().encode(plain))
  return { nonce, sealed }
}

test('cifra e decifra o texto original', () => {
  const { nonce, sealed } = seal('{"name":"Dona Maria","photo":"data:image/jpeg;base64,AAAA"}')
  assert.equal(new TextDecoder().decode(gcm(key, nonce).decrypt(sealed)), '{"name":"Dona Maria","photo":"data:image/jpeg;base64,AAAA"}')
})

test('o texto cifrado não contém o texto original', () => {
  const { sealed } = seal('Dona Maria')
  assert.ok(!Buffer.from(sealed).includes(Buffer.from('Dona Maria')))
})

test('valor adulterado não passa na autenticação', () => {
  const { nonce, sealed } = seal('segredo')
  sealed[0] ^= 1
  assert.throws(() => gcm(key, nonce).decrypt(sealed))
})

test('chave de outra instalação não decifra', () => {
  const { nonce, sealed } = seal('segredo')
  assert.throws(() => gcm(randomBytes(32), nonce).decrypt(sealed))
})

test('o mesmo texto cifrado duas vezes difere (nonce aleatório)', () => {
  assert.notDeepEqual(seal('igual').sealed, seal('igual').sealed)
})
