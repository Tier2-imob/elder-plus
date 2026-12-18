import assert from 'node:assert/strict'
import test from 'node:test'

import { normalizeSearch, searchEntries } from '../../src/services/search.ts'

const all = {
  hasCircle: true,
  seeRoutine: true,
  editRoutine: true,
  seeHealth: true,
  editHealth: true,
  seeDocuments: true,
  manageMembers: true,
}
const ids = (text, can = all) => searchEntries(text, can).map((e) => e.id)

test('normaliza acentos, caixa e pontuação', () => {
  assert.equal(normalizeSearch('  SAÚDE,  da   Família! '), 'saude da familia')
})

test('acha por título, com e sem acento', () => {
  assert.equal(ids('saude')[0], 'saude')
  assert.equal(ids('Saúde')[0], 'saude')
  assert.equal(ids('familia')[0], 'familia')
})

test('"nova tarefa" leva à ação, não só à rotina', () => {
  assert.equal(ids('nova tarefa')[0], 'nova-tarefa')
  assert.equal(searchEntries('nova tarefa', all)[0].target.action, 'nova-tarefa')
})

test('acha por palavra-chave e por prefixo', () => {
  assert.ok(ids('remedio').includes('novo-medicamento'))
  assert.ok(ids('carteir').includes('novo-cartao'))
  assert.ok(ids('exame').includes('prontuario'))
  assert.ok(ids('circulo').includes('familia'))
  assert.ok(ids('tema escuro').includes('contraste'))
  assert.ok(ids('recados').includes('mural'))
})

test('opções da conta aparecem', () => {
  assert.ok(ids('conta').includes('conta'))
  assert.ok(ids('emergencia').includes('emergencia'))
  assert.ok(ids('categorias').includes('categorias'))
  assert.ok(ids('perfis').includes('perfis'))
})

test('todas as palavras precisam combinar', () => {
  assert.deepEqual(ids('tarefa zzz'), [])
  assert.deepEqual(ids(''), [])
  assert.deepEqual(ids('   '), [])
})

test('atalhos somem sem permissão ou sem círculo', () => {
  const viewer = { ...all, editRoutine: false, editHealth: false, manageMembers: false, seeDocuments: false }
  assert.ok(!ids('nova tarefa', viewer).includes('nova-tarefa'))
  assert.ok(!ids('medicamento', viewer).includes('novo-medicamento'))
  assert.ok(!ids('convidar', viewer).includes('convidar'))
  assert.ok(!ids('prontuario', viewer).includes('prontuario'))
  const none = { hasCircle: false, seeRoutine: false, editRoutine: false, seeHealth: false, editHealth: false, seeDocuments: false, manageMembers: false }
  assert.deepEqual(ids('saude', none), [])
  assert.ok(ids('conta', none).includes('conta'))
  assert.ok(ids('mural', none).includes('mural'))
})

test('limita a quantidade de resultados', () => {
  assert.ok(searchEntries('a', all, undefined, 3).length <= 3)
})
