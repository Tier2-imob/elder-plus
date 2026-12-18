import assert from 'node:assert/strict'
import test from 'node:test'

import { passwordProblem } from '../../src/services/password-policy.ts'

test('vazia, curta, comum e repetida são recusadas', () => {
  assert.ok(passwordProblem(''))
  assert.ok(passwordProblem('abc123'))
  assert.ok(passwordProblem('1234567'))
  assert.ok(passwordProblem('12345678'))
  assert.ok(passwordProblem('Senha123'))
  assert.ok(passwordProblem('aaaaaaaaaa'))
})

test('aceita senha de 8+ caracteres que não é comum', () => {
  assert.equal(passwordProblem('minhacasa42'), undefined)
  assert.equal(passwordProblem('café com leite de manhã'), undefined)
})
