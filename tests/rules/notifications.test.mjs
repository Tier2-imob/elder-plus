// Notificações push: o campo `lastActionBy` nas tarefas (quem fez a ação, para não avisar a própria pessoa),
// os alertas de emergência (`emergencyEvents`) e os aparelhos/preferências do próprio usuário
// (users/{uid}/devices e users/{uid}/settings).
import { deleteDoc, deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc, addDoc, collection } from 'firebase/firestore'

import { check, scenario, setup } from './helpers.mjs'

scenario('notifications', async () => {
  const env = await setup('notifications')
  const admin = async (fn) => {
    await env.withSecurityRulesDisabled(async (c) => { await fn(c.firestore()) })
  }
  const ALL = ['ver-rotina', 'editar-rotina', 'concluir-tarefas', 'ver-saude', 'editar-saude', 'gerenciar-membros']

  await admin(async (db) => {
    for (const u of ['ana', 'bia', 'zed']) {
      await setDoc(doc(db, 'users', u), { name: u, role: 'family', roles: ['family'], termsVersion: '1.0', circleIds: u === 'zed' ? [] : ['c1'] })
    }
    await setDoc(doc(db, 'circles', 'c1'), { subject: { name: 'Dona Maria', uid: null }, createdBy: 'ana', memberCount: 2, emergencyCount: 0, status: 'ativo' })
    await setDoc(doc(db, 'circles', 'c1', 'members', 'ana'), { name: 'ana', role: 'admin', permissions: ALL, status: 'ativo' })
    await setDoc(doc(db, 'circles', 'c1', 'members', 'bia'), { name: 'bia', role: 'familiar', permissions: ['ver-rotina', 'concluir-tarefas'], status: 'ativo' })
    await setDoc(doc(db, 'circles', 'c1', 'tasks', 't1'), { title: 't1', dayKey: '2026-11-12', time: '09:00', done: false, order: 0, assigneeId: 'bia', assignee: 'bia' })
  })
  const as = (uid) => env.authenticatedContext(uid).firestore()
  const [ana, bia, zed] = ['ana', 'bia', 'zed'].map(as)
  const t = (db) => doc(db, 'circles', 'c1', 'tasks', 't1')

  // ─── lastActionBy nas tarefas ───
  await check('concluir grava quem concluiu', true, () => updateDoc(t(bia), { done: true, awaitingBy: deleteField(), awaitingAt: deleteField(), lastActionBy: 'bia' }))
  await check('desmarcar grava quem desmarcou', true, () => updateDoc(t(ana), { done: false, lastActionBy: 'ana' }))
  await check('a responsavel avisa que fez e grava quem avisou', true, () =>
    updateDoc(t(bia), { awaitingBy: { uid: 'bia', name: 'bia' }, awaitingAt: serverTimestamp(), lastActionBy: 'bia' })
  )
  await check('quem avisou desfaz o aviso e grava quem desfez', true, () =>
    updateDoc(t(bia), { awaitingBy: deleteField(), awaitingAt: deleteField(), lastActionBy: 'bia' })
  )
  await check('editar o horario com lastActionBy', true, () => updateDoc(t(ana), { time: '10:00', lastActionBy: 'ana' }))
  await check('lastActionBy nao libera outros campos para quem so conclui', false, () => updateDoc(t(bia), { done: true, title: 'x', lastActionBy: 'bia' }))

  // ─── Alertas de emergência ───
  const events = (db) => collection(db, 'circles', 'c1', 'emergencyEvents')
  await check('membro ativo aciona o alerta', true, () => addDoc(events(bia), { by: 'bia', byName: 'bia', at: serverTimestamp() }))
  await check('alerta em nome de outra pessoa: recusado', false, () => addDoc(events(bia), { by: 'ana', byName: 'ana', at: serverTimestamp() }))
  await check('alerta com campo extra: recusado', false, () => addDoc(events(bia), { by: 'bia', byName: 'bia', at: serverTimestamp(), extra: 1 }))
  await check('alerta com horario falso: recusado', false, () => addDoc(events(bia), { by: 'bia', byName: 'bia', at: new Date('2020-01-01') }))
  await check('quem e de fora nao aciona o alerta', false, () => addDoc(events(zed), { by: 'zed', byName: 'zed', at: serverTimestamp() }))
  await check('ninguem le os alertas pelo app', false, () => getDoc(doc(events(ana), 'x')))
  await admin(async (db) => setDoc(doc(db, 'circles', 'c1', 'emergencyEvents', 'e1'), { by: 'bia', byName: 'bia', at: new Date() }))
  await check('alerta nao se edita', false, () => updateDoc(doc(events(bia), 'e1'), { byName: 'outro' }))
  await check('alerta nao se apaga pelo app', false, () => deleteDoc(doc(events(ana), 'e1')))

  // ─── Aparelhos e preferências (do próprio usuário) ───
  await check('registra o proprio aparelho', true, () => setDoc(doc(bia, 'users', 'bia', 'devices', 'tok123'), { token: 'tok123', platform: 'android', updatedAt: serverTimestamp() }))
  const dev = (db, id = 'tok123') => doc(db, 'users', 'bia', 'devices', id)
  const devData = (id = 'tok123') => ({ token: id, platform: 'android', updatedAt: serverTimestamp() })
  await check('regravar o aparelho logo em seguida: recusado (trava de 1 minuto)', false, () => setDoc(dev(bia), devData()))
  await admin(async (db) => setDoc(dev(db), { token: 'tok123', platform: 'android', updatedAt: new Date(Date.now() - 2 * 60 * 1000) }))
  await check('regravar depois de 1 minuto', true, () => setDoc(dev(bia), devData()))
  await admin(async (db) => setDoc(dev(db), { token: 'tok123', platform: 'android' }))
  await check('regravar aparelho antigo sem data', true, () => setDoc(dev(bia), devData()))
  await check('aparelho com token diferente do id: recusado', false, () => setDoc(dev(bia, 'tokA'), { ...devData('tokA'), token: 'tokB' }))
  await check('aparelho com campo extra: recusado', false, () => setDoc(dev(bia, 'tokC'), { ...devData('tokC'), extra: 1 }))
  await check('aparelho com data falsa: recusado', false, () => setDoc(dev(bia, 'tokD'), { ...devData('tokD'), updatedAt: new Date('2020-01-01') }))
  await check('le o proprio aparelho', true, () => getDoc(dev(bia)))
  await check('outra pessoa nao le o aparelho', false, () => getDoc(dev(ana)))
  await check('outra pessoa nao apaga o aparelho', false, () => deleteDoc(dev(ana)))
  await check('apaga o proprio aparelho', true, () => deleteDoc(doc(bia, 'users', 'bia', 'devices', 'tok123')))
  await check('grava as proprias preferencias', true, () => setDoc(doc(bia, 'users', 'bia', 'settings', 'notifications'), { quietHours: false }))
  await check('nao registra aparelho na conta de outra pessoa', false, () => setDoc(doc(bia, 'users', 'ana', 'devices', 'tokX'), { token: 'tokX', platform: 'android' }))
  await check('nao le as preferencias de outra pessoa', false, () => getDoc(doc(bia, 'users', 'ana', 'settings', 'notifications')))
})
