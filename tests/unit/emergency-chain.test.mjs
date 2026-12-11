import assert from 'node:assert/strict'
import test from 'node:test'

import { SHORT_CALL_SECONDS, afterCall } from '../../src/services/emergency-chain.ts'

test('sem próximo contato a sequência termina, qualquer que seja a duração', () => {
  assert.equal(afterCall(3, false), 'finish')
  assert.equal(afterCall(300, false), 'finish')
})

test('ligação curta chama o próximo contato sozinha', () => {
  assert.equal(afterCall(0, true), 'next')
  assert.equal(afterCall(SHORT_CALL_SECONDS - 1, true), 'next')
})

test('ligação longa pergunta se a pessoa conseguiu falar com alguém', () => {
  assert.equal(afterCall(SHORT_CALL_SECONDS, true), 'ask')
  assert.equal(afterCall(120, true), 'ask')
})
