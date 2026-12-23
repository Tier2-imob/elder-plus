import assert from 'node:assert/strict'
import test from 'node:test'

import {
  USAGE_LIMITS,
  exceedsCount,
  exceedsStorage,
  limitError,
  limitMessage,
  limitMessageOf,
} from '../../src/services/circle-limits.ts'

test('contagem: o último item ainda cabe, o seguinte não', () => {
  assert.equal(exceedsCount('tasks', USAGE_LIMITS.tasks - 1), false)
  assert.equal(exceedsCount('tasks', USAGE_LIMITS.tasks), true)
})

test('contagem: uma série de tarefas conta todas de uma vez', () => {
  assert.equal(exceedsCount('tasks', USAGE_LIMITS.tasks - 10, 10), false)
  assert.equal(exceedsCount('tasks', USAGE_LIMITS.tasks - 10, 11), true)
})

test('armazenamento: exatamente o limite cabe, um byte a mais não', () => {
  assert.equal(exceedsStorage(USAGE_LIMITS.storageBytes - 100, 100), false)
  assert.equal(exceedsStorage(USAGE_LIMITS.storageBytes - 100, 101), true)
  assert.equal(exceedsStorage(USAGE_LIMITS.storageBytes + 1), true)
})

test('os limites de cada tipo são independentes', () => {
  assert.equal(exceedsCount('medications', USAGE_LIMITS.medications), true)
  assert.equal(exceedsCount('documents', USAGE_LIMITS.documents - 1), false)
})

test('erro de limite vira mensagem; outro erro, não', () => {
  for (const kind of ['tasks', 'medications', 'documents', 'storage']) {
    const e = limitError(kind)
    assert.equal(limitMessageOf(e), limitMessage(e.code))
    assert.match(limitMessageOf(e), /limite/)
  }
  assert.equal(limitMessageOf(new Error('network')), undefined)
  assert.equal(limitMessageOf({ code: 'storage/unauthorized' }), undefined)
  assert.equal(limitMessageOf(null), undefined)
})
