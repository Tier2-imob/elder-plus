import assert from 'node:assert/strict'
import test from 'node:test'

import { buildMessage, allowed, isDeadToken } from '../../functions/src/core/delivery.ts'
import { dueDoseReminders, dueTaskReminders, planDoseReminder, planTaskReminder } from '../../functions/src/core/reminders.ts'
import { localParts, parseMinutes } from '../../functions/src/core/time.ts'
import { normalizePrefs } from '../../src/services/notifications/categories.ts'

// 2026-12-22 em Brasília (UTC-3, sem horário de verão): 12:00 UTC = 09:00 local.
const at = (hhmm) => new Date(`2026-12-22T${hhmm}:00-03:00`)

test('fuso: o dia e a hora são os de Brasília, não os do servidor (UTC)', () => {
  const p = localParts(new Date('2026-12-23T01:30:00Z')) // 22:30 do dia 22 em Brasília
  assert.equal(p.dayKey, '2026-12-22')
  assert.equal(p.hour, 22)
  assert.equal(p.minutes, 22 * 60 + 30)
  assert.equal(parseMinutes('08:05'), 485)
  assert.equal(parseMinutes('25:00'), null)
  assert.equal(parseMinutes(undefined), null)
})

const task = (over = {}) => ({ id: 't1', circleId: 'c1', title: 'Consulta', time: '10:00', done: false, assigneeId: 'bia', ...over })

test('tarefa chegando: até 30 min antes, só com responsável', () => {
  assert.equal(dueTaskReminders([task()], '2026-12-22', 9 * 60 + 29).length, 0) // 31 min antes: ainda não
  assert.deepEqual(dueTaskReminders([task()], '2026-12-22', 9 * 60 + 30).map((r) => r.kind), ['soon']) // 30 min antes
  assert.equal(dueTaskReminders([task()], '2026-12-22', 9 * 60 + 55).length, 1)
  assert.equal(dueTaskReminders([task()], '2026-12-22', 9 * 60).length, 0) // 60 min antes
  // Sem responsável também há aviso (vai aos gerentes).
  assert.deepEqual(dueTaskReminders([task({ assigneeId: undefined })], '2026-12-22', 9 * 60 + 40).map((r) => r.kind), ['soon'])
})

test('tarefa atrasada: de 30 min a 4 h depois, nunca se concluída ou já avisada como feita', () => {
  assert.equal(dueTaskReminders([task()], '2026-12-22', 10 * 60 + 29).length, 0)
  const late = dueTaskReminders([task()], '2026-12-22', 10 * 60 + 35)
  assert.deepEqual(late.map((r) => r.kind), ['late'])
  assert.equal(dueTaskReminders([task()], '2026-12-22', 14 * 60 + 5).length, 0)
  assert.equal(dueTaskReminders([task({ done: true })], '2026-12-22', 10 * 60 + 35).length, 0)
  assert.equal(dueTaskReminders([task({ awaitingBy: { uid: 'bia' } })], '2026-12-22', 10 * 60 + 35).length, 0)
})

test('o aviso de tarefa tem chave por tarefa e dia (não repete)', () => {
  const [a] = dueTaskReminders([task()], '2026-12-22', 10 * 60 + 35)
  const [b] = dueTaskReminders([task()], '2026-12-23', 10 * 60 + 35)
  assert.notEqual(a.key, b.key)
})

test('tarefa atrasada vai ao responsável e aos gerentes; chegando, só ao responsável', () => {
  const members = [
    { uid: 'ana', permissions: ['ver-rotina', 'gerenciar-membros'], status: 'ativo' },
    { uid: 'bia', permissions: ['ver-rotina'], status: 'ativo' },
    { uid: 'caio', permissions: ['ver-rotina'], status: 'ativo' },
  ]
  const soon = planTaskReminder({ task: task(), kind: 'soon', key: 'k' }, members)
  assert.deepEqual(soon.map((i) => i.uid), ['bia'])
  const late = planTaskReminder({ task: task(), kind: 'late', key: 'k' }, members)
  assert.deepEqual(late.map((i) => i.uid).sort(), ['ana', 'bia'])
})

test('tarefa sem responsável: o aviso de horário vai só aos gerentes, nunca ao círculo todo', () => {
  const members = [
    { uid: 'ana', permissions: ['ver-rotina', 'gerenciar-membros'], status: 'ativo' },
    { uid: 'bia', permissions: ['ver-rotina'], status: 'ativo' },
    { uid: 'caio', permissions: ['ver-rotina'], status: 'ativo' },
  ]
  const open = task({ assigneeId: undefined })
  assert.deepEqual(planTaskReminder({ task: open, kind: 'soon', key: 'k' }, members).map((i) => i.uid), ['ana'])
  assert.deepEqual(planTaskReminder({ task: open, kind: 'late', key: 'k' }, members).map((i) => i.uid), ['ana'])
})

const med = (over = {}) => ({ id: 'm1', circleId: 'c1', name: 'Losartana', times: ['08:00', '20:00'], createdAtMs: new Date('2026-12-01T00:00:00-03:00').getTime(), ...over })

test('hora do remédio: nos primeiros 30 min do horário', () => {
  const due = dueDoseReminders([med()], at('08:10'))
  assert.deepEqual(due.map((d) => [d.time, d.kind]), [['08:00', 'now']])
  assert.equal(due[0].doseId, 'm1_2026-12-22_0800')
  assert.equal(dueDoseReminders([med()], at('08:45')).length, 0)
  assert.equal(dueDoseReminders([med()], at('07:50')).length, 0)
})

test('dose sem registro: de 1 h a 4 h depois do horário', () => {
  const due = dueDoseReminders([med()], at('09:10'))
  assert.deepEqual(due.map((d) => [d.time, d.kind]), [['08:00', 'missed']])
  assert.equal(dueDoseReminders([med()], at('12:30')).length, 0)
})

test('remédio cadastrado hoje depois do horário não gera aviso daquela dose', () => {
  const created = new Date('2026-12-22T09:00:00-03:00').getTime()
  assert.equal(dueDoseReminders([med({ createdAtMs: created })], at('09:10')).length, 0) // 08:00 já tinha passado
  assert.equal(dueDoseReminders([med({ createdAtMs: created })], at('20:10')).length, 1) // 20:00 vale
})

test('remédio fora do dia do esquema não gera aviso', () => {
  // 2026-12-22 é terça (1); o esquema é só segunda (0).
  const schedule = { freq: 'days', days: [0], startDate: '2026-12-01', endDate: null }
  assert.equal(dueDoseReminders([med({ schedule })], at('08:10')).length, 0)
})

test('aviso de dose é urgente e vai a quem vê a saúde', () => {
  const members = [
    { uid: 'ana', permissions: ['ver-saude'], status: 'ativo' },
    { uid: 'bia', permissions: ['ver-rotina'], status: 'ativo' },
  ]
  const [reminder] = dueDoseReminders([med()], at('08:10'))
  const out = planDoseReminder(reminder, members)
  assert.deepEqual(out.map((o) => o.uid), ['ana'])
  assert.equal(out[0].note.urgent, true)
  assert.equal(out[0].note.neutral.body, 'Hora do medicamento')
  assert.ok(!/Losartana/.test(JSON.stringify(out[0].note.neutral)))
  assert.match(out[0].note.detailed.body, /Losartana/)
})

test('mensagem: neutra por padrão, detalhada se a pessoa ligar; canal e rota corretos', () => {
  const [reminder] = dueDoseReminders([med()], at('08:10'))
  const [{ note }] = planDoseReminder(reminder, [{ uid: 'ana', permissions: ['ver-saude'], status: 'ativo' }])
  const neutral = buildMessage('tok', note, normalizePrefs({}))
  assert.equal(neutral.notification.body, 'Hora do medicamento')
  assert.equal(neutral.android.notification.channelId, 'medicamentos')
  assert.equal(neutral.data.route, '/care')
  const detailed = buildMessage('tok', note, normalizePrefs({ showDetails: true }))
  assert.match(detailed.notification.body, /Losartana/)
})

test('entrega: silêncio da noite e categoria desligada', () => {
  const [reminder] = dueDoseReminders([med()], at('08:10'))
  const [{ note }] = planDoseReminder(reminder, [{ uid: 'ana', permissions: ['ver-saude'], status: 'ativo' }])
  assert.equal(allowed(normalizePrefs({}), note, 23), true) // urgente passa à noite
  assert.equal(allowed(normalizePrefs({ categories: { medicamentos: false } }), note, 12), false)
})

test('token morto é reconhecido', () => {
  assert.equal(isDeadToken('messaging/registration-token-not-registered'), true)
  assert.equal(isDeadToken('messaging/internal-error'), false)
})
