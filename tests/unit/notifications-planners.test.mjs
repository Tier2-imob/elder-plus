import assert from 'node:assert/strict'
import test from 'node:test'

import {
  planContactsChanged,
  planDirectNote,
  planEmergency,
  planMedicationChange,
  planMemberCreated,
  planMemberDeleted,
  planMemberUpdated,
  planNote,
  planStockLow,
  planTaskCreated,
  planTaskUpdated,
} from '../../functions/src/core/planners.ts'

const m = (uid, permissions = [], status = 'ativo') => ({ uid, name: uid, permissions, status })
const MANAGE = ['ver-rotina', 'gerenciar-membros']
const members = [m('ana', MANAGE), m('bia', ['ver-rotina', 'ver-saude']), m('caio', ['ver-rotina', 'editar-saude', 'ver-saude']), m('dora', MANAGE, 'pendente')]
const uids = (items) => items.map((i) => i.uid).sort()

test('recado do mural: todos os ativos, menos o autor e os pendentes', () => {
  const out = planNote({ authorUid: 'ana', authorName: 'Ana', text: 'Oi' }, 'c1', members)
  assert.deepEqual(uids(out), ['bia', 'caio'])
  assert.equal(out[0].note.category, 'mural')
  assert.equal(out[0].note.neutral.body, 'Novo recado no mural')
  assert.equal(out[0].note.detailed.title, 'Ana no mural')
})

test('texto neutro nunca traz nome nem conteúdo', () => {
  const out = planNote({ authorUid: 'ana', authorName: 'Ana Maria', text: 'Remédio da vovó' }, 'c1', members)
  for (const { note } of out) {
    assert.ok(!/Ana|vovó|Remédio/.test(JSON.stringify(note.neutral)))
  }
})

test('recado direto: só o destinatário', () => {
  const out = planDirectNote({ authorName: 'Ana', toUid: 'bia', text: 'Oi' }, 'c1', members)
  assert.deepEqual(uids(out), ['bia'])
})

test('tarefa criada com responsável: só ele, e não se ele mesmo criou', () => {
  assert.deepEqual(uids(planTaskCreated({ title: 'X', assigneeId: 'bia', createdBy: { uid: 'ana' } }, members)), ['bia'])
  assert.deepEqual(planTaskCreated({ title: 'X', assigneeId: 'bia', createdBy: { uid: 'bia' } }, members), [])
  assert.deepEqual(planTaskCreated({ title: 'X', createdBy: { uid: 'ana' } }, members), [])
})

test('tarefa trocou de responsável: avisa o novo, menos se foi ele quem trocou', () => {
  const before = { title: 'X', assigneeId: 'bia' }
  assert.deepEqual(uids(planTaskUpdated(before, { ...before, assigneeId: 'caio', lastActionBy: 'ana' }, members)), ['caio'])
  assert.deepEqual(planTaskUpdated(before, { ...before, assigneeId: 'caio', lastActionBy: 'caio' }, members), [])
})

test('tarefa concluída: os gerentes, menos quem concluiu', () => {
  const before = { title: 'X', done: false }
  assert.deepEqual(uids(planTaskUpdated(before, { ...before, done: true, lastActionBy: 'bia' }, members)), ['ana'])
  assert.deepEqual(planTaskUpdated(before, { ...before, done: true, lastActionBy: 'ana' }, members), [])
})

test('aviso de que fez: os gerentes confirmam; devolvido: quem avisou fica sabendo', () => {
  const base = { title: 'X', done: false }
  const awaiting = { ...base, awaitingBy: { uid: 'bia', name: 'bia' }, lastActionBy: 'bia' }
  assert.deepEqual(uids(planTaskUpdated(base, awaiting, members)), ['ana'])
  assert.deepEqual(uids(planTaskUpdated(awaiting, { ...base, lastActionBy: 'ana' }, members)), ['bia'])
  // quem avisou desfez o próprio aviso: ninguém é avisado
  assert.deepEqual(planTaskUpdated(awaiting, { ...base, lastActionBy: 'bia' }, members), [])
})

test('concluir um aviso pendente conta só como concluída', () => {
  const awaiting = { title: 'X', done: false, awaitingBy: { uid: 'bia', name: 'bia' } }
  const out = planTaskUpdated(awaiting, { title: 'X', done: true, lastActionBy: 'ana' }, members)
  assert.equal(out.length, 0) // ana é a única gerente e foi quem concluiu
  const out2 = planTaskUpdated(awaiting, { title: 'X', done: true, lastActionBy: 'bia' }, members)
  assert.deepEqual(uids(out2), ['ana'])
})

test('medicamento: novo ou alterado avisa quem vê a saúde; só mexer no estoque, não', () => {
  const med = { name: 'A', dose: '1', times: ['08:00'], stock: 10, lastActionBy: 'bia' }
  assert.deepEqual(uids(planMedicationChange(null, med, members)), ['caio'])
  assert.deepEqual(planMedicationChange(med, { ...med, stock: 9 }, members), [])
  assert.deepEqual(uids(planMedicationChange(med, { ...med, times: ['08:00', '20:00'], lastActionBy: 'caio' }, members)), ['bia'])
})

test('estoque baixo: avisa quando cruza 3 dias, uma vez só', () => {
  const med = { name: 'A', times: ['08:00', '20:00'], stock: 8, stockUnit: 'comprimidos' } // 4 dias
  assert.deepEqual(uids(planStockLow(med, { ...med, stock: 6 }, members)), ['caio']) // 3 dias: cruzou
  assert.deepEqual(planStockLow({ ...med, stock: 6 }, { ...med, stock: 4 }, members), []) // já estava baixo
  assert.deepEqual(planStockLow(med, { ...med, stock: 7 }, members), []) // ainda acima
})

test('pedido de entrada: gerentes ativos; quem convidou recebe o aviso de convite aceito', () => {
  const out = planMemberCreated({ uid: 'novo', name: 'Novo', status: 'pendente', invitedBy: 'ana' }, [...members, m('eva', MANAGE)])
  assert.deepEqual(uids(out), ['ana', 'eva'])
  assert.equal(out.find((o) => o.uid === 'ana').note.neutral.body, 'Seu convite foi aceito')
  assert.equal(out.find((o) => o.uid === 'eva').note.neutral.body, 'Há um pedido de entrada aguardando aprovação')
  assert.deepEqual(planMemberCreated({ uid: 'ana', status: 'ativo' }, members), [])
})

test('membro aprovado ou com permissões mudadas recebe aviso próprio', () => {
  assert.equal(planMemberUpdated({ status: 'pendente' }, { uid: 'bia', status: 'ativo', permissions: [] })[0].note.neutral.body, 'Sua entrada no círculo foi aprovada')
  const perms = planMemberUpdated({ status: 'ativo', permissions: ['ver-rotina'] }, { uid: 'bia', status: 'ativo', permissions: ['ver-rotina', 'editar-rotina'] })
  assert.equal(perms[0].note.neutral.body, 'Suas permissões no círculo mudaram')
  const gains = planMemberUpdated({ status: 'ativo', permissions: [] }, { uid: 'bia', status: 'ativo', permissions: ['gerenciar-membros'] })
  assert.equal(gains[0].note.neutral.body, 'Você agora gerencia o círculo')
  assert.deepEqual(planMemberUpdated({ status: 'ativo', permissions: ['a'] }, { uid: 'bia', status: 'ativo', permissions: ['a'] }), [])
})

test('membro que saiu: removido, recusado ou círculo encerrado; quem saiu sozinho não é avisado', () => {
  const ended = planMemberDeleted({ uid: 'bia', status: 'ativo' }, { circleExists: false, stale: true })
  assert.equal(ended[0].note.neutral.body, 'Um círculo foi encerrado')
  const removed = planMemberDeleted({ uid: 'bia', status: 'ativo' }, { circleExists: true, stale: true })
  assert.equal(removed[0].note.neutral.body, 'Você foi removido de um círculo')
  const rejected = planMemberDeleted({ uid: 'bia', status: 'pendente' }, { circleExists: true, stale: true })
  assert.equal(rejected[0].note.neutral.body, 'Seu pedido de entrada não foi aprovado')
  assert.deepEqual(planMemberDeleted({ uid: 'bia', status: 'ativo' }, { circleExists: true, stale: false }), [])
})

test('emergência: todos os ativos menos quem acionou, urgente e com texto neutro', () => {
  const out = planEmergency({ by: 'ana', byName: 'Ana' }, members)
  assert.deepEqual(uids(out), ['bia', 'caio'])
  assert.ok(out.every((o) => o.note.urgent && o.note.category === 'emergencia'))
  assert.ok(!/Ana/.test(out[0].note.neutral.body))
})

test('contatos de emergência alterados: o círculo, menos a própria pessoa', () => {
  assert.deepEqual(uids(planContactsChanged({ uid: 'bia', name: 'Bia' }, members)), ['ana', 'caio'])
})
