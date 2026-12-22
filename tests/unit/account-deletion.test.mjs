import assert from 'node:assert/strict'
import test from 'node:test'

import { isDeleteConfirmed, planCircleAction, summarizePlan } from '../../src/services/account-deletion.ts'

const member = (uid, role, permissions = [], status = 'ativo') => ({ uid, name: uid, role, permissions, status })
const MANAGE = ['ver-rotina', 'gerenciar-membros']

test('titular com conta: encerra o círculo, mesmo com outras pessoas', () => {
  const me = member('maria', 'titular', MANAGE)
  const members = [me, member('ana', 'familiar', ['ver-rotina']), member('bia', 'admin', MANAGE)]
  assert.equal(planCircleAction({ me, members, subjectUid: 'maria' }), 'dissolve')
})

test('gerente sozinha num círculo de titular nominal: encerra', () => {
  const me = member('ana', 'admin', MANAGE)
  assert.equal(planCircleAction({ me, members: [me], subjectUid: null }), 'dissolve')
})

test('gerente sozinha, só com pedidos pendentes: encerra (os pedidos caem junto)', () => {
  const me = member('ana', 'admin', MANAGE)
  const members = [me, member('pen', 'familiar', ['ver-rotina'], 'pendente')]
  assert.equal(planCircleAction({ me, members, subjectUid: null }), 'dissolve')
})

test('única gerente com outras pessoas ativas: bloqueia', () => {
  const me = member('ana', 'admin', MANAGE)
  const members = [me, member('bia', 'familiar', ['ver-rotina'])]
  assert.equal(planCircleAction({ me, members, subjectUid: null }), 'blocked')
})

test('única gerente num círculo com titular com conta: bloqueia (não dá para encerrar)', () => {
  const me = member('ana', 'admin', MANAGE)
  const members = [me, member('maria', 'titular', MANAGE)]
  // a titular também gerencia, então ana pode sair
  assert.equal(planCircleAction({ me, members, subjectUid: 'maria' }), 'leave')
  // sem nenhuma outra gerente ativa e com titular com conta ausente: nunca deixa o círculo sem gestão
  assert.equal(planCircleAction({ me, members: [me], subjectUid: 'maria' }), 'blocked')
})

test('há outra gerente ativa: só sai', () => {
  const me = member('ana', 'admin', MANAGE)
  const members = [me, member('bia', 'admin', MANAGE)]
  assert.equal(planCircleAction({ me, members, subjectUid: null }), 'leave')
})

test('outra gerente só pendente não conta: bloqueia', () => {
  const me = member('ana', 'admin', MANAGE)
  const members = [me, member('bia', 'admin', MANAGE, 'pendente'), member('cho', 'familiar', ['ver-rotina'])]
  assert.equal(planCircleAction({ me, members, subjectUid: null }), 'blocked')
})

test('membro comum e pendente: só saem', () => {
  const common = member('cho', 'familiar', ['ver-rotina'])
  assert.equal(planCircleAction({ me: common, members: [member('ana', 'admin', MANAGE), common], subjectUid: null }), 'leave')
  const pending = member('pen', 'familiar', ['ver-rotina'], 'pendente')
  assert.equal(planCircleAction({ me: pending, members: [], subjectUid: null }), 'leave')
})

test('resumo do plano', () => {
  const s = summarizePlan([
    { circleId: 'a', name: 'Dona Maria', action: 'dissolve' },
    { circleId: 'b', name: 'Seu João', action: 'leave' },
    { circleId: 'c', name: 'Dona Rita', action: 'blocked' },
    { circleId: 'd', name: '?', action: 'stale' },
  ])
  assert.deepEqual(s, { dissolve: ['Dona Maria'], leave: ['Seu João'], blocked: ['Dona Rita'], isBlocked: true })
  assert.equal(summarizePlan([{ circleId: 'a', name: 'x', action: 'leave' }]).isBlocked, false)
  assert.equal(summarizePlan([]).isBlocked, false)
})

test('confirmação digitada', () => {
  assert.equal(isDeleteConfirmed('EXCLUIR'), true)
  assert.equal(isDeleteConfirmed('  excluir '), true)
  assert.equal(isDeleteConfirmed('excluir conta'), false)
  assert.equal(isDeleteConfirmed(''), false)
})
