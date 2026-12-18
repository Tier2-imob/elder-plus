import assert from 'node:assert/strict'
import test from 'node:test'

globalThis.__DEV__ = true
const { sanitizeLogArgs, installSafeConsole } = await import('../../src/services/safe-console.ts')

test('mantém textos do app e mostra só o código dos erros', () => {
  const firebaseError = Object.assign(new Error('Missing permissions for /circles/abc/members/uid123'), { code: 'permission-denied' })
  assert.deepEqual(sanitizeLogArgs(['listDocuments failed', firebaseError]), ['listDocuments failed', '[erro permission-denied]'])
})

test('omite objetos e erros sem código', () => {
  assert.deepEqual(sanitizeLogArgs([{ name: 'Dona Maria' }, new Error('x@y.com'), 42]), ['[dado omitido]', '[erro]', '[dado omitido]'])
})

test('textos muito longos são cortados', () => {
  assert.equal(sanitizeLogArgs(['a'.repeat(500)])[0].length, 121)
})

test('instalação: log calado, warn e error filtrados', () => {
  const seen = []
  const fake = { log: () => seen.push('log'), info: () => seen.push('info'), debug: () => seen.push('debug'), warn: (...a) => seen.push(['warn', ...a]), error: (...a) => seen.push(['error', ...a]) }
  installSafeConsole(fake)
  fake.log('segredo')
  fake.info('segredo')
  fake.debug('segredo')
  fake.warn('falhou', { cpf: '123' })
  fake.error('falhou', Object.assign(new Error('detalhe'), { code: 'unavailable' }))
  assert.deepEqual(seen, [['warn', 'falhou', '[dado omitido]'], ['error', 'falhou', '[erro unavailable]']])
})
