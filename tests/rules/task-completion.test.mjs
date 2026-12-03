// Concluir tarefas: quem tem `concluir-tarefas` conclui, desmarca, confirma e devolve; quem só edita a
// rotina não toca na conclusão; a pessoa responsável pela tarefa pode avisar que a fez (e desfazer o
// próprio aviso), e o gestor confirma ou devolve a tarefa a pendente.
import { collection, deleteField, doc, setDoc, addDoc, updateDoc, serverTimestamp, writeBatch } from 'firebase/firestore'

import { check, scenario, setup } from './helpers.mjs'

scenario('task-completion', async () => {
  const env = await setup('task-completion')
  const admin = async (fn) => {
    let out
    await env.withSecurityRulesDisabled(async (c) => { out = await fn(c.firestore()) })
    return out
  }
  const ALL = ['ver-rotina', 'editar-rotina', 'concluir-tarefas', 'ver-saude', 'editar-saude', 'gerenciar-membros']

  await admin(async (db) => {
    for (const u of ['ana', 'bia', 'cho', 'dan', 'zed']) {
      await setDoc(doc(db, 'users', u), { name: u, role: 'family', roles: ['family'], termsVersion: '1.0', circleIds: u === 'zed' ? [] : ['c1'] })
    }
    await setDoc(doc(db, 'circles', 'c1'), { subject: { name: 'Dona Maria', uid: null }, createdBy: 'ana', memberCount: 4, emergencyCount: 0 })
    const member = (uid, role, permissions) => setDoc(doc(db, 'circles', 'c1', 'members', uid), { name: uid, role, permissions, status: 'ativo' })
    await member('ana', 'admin', ALL)
    // Edita a rotina mas NÃO conclui tarefas.
    await member('bia', 'familiar', ['ver-rotina', 'editar-rotina'])
    // Só vê a rotina.
    await member('cho', 'observador', ['ver-rotina'])
    // Conclui tarefas, sem editar a rotina.
    await member('dan', 'familiar', ['ver-rotina', 'concluir-tarefas'])
    const task = (id, extra = {}) => setDoc(doc(db, 'circles', 'c1', 'tasks', id), { title: id, dayKey: '2026-11-12', time: '09:00', done: false, order: 0, ...extra })
    await task('t1', { assigneeId: 'bia', assignee: 'bia' })
    await task('t2', { assigneeId: 'cho', assignee: 'cho' })
    await task('t3', { assigneeId: 'bia', assignee: 'bia', awaitingBy: { uid: 'bia', name: 'bia' }, awaitingAt: new Date() })
    await task('t4', { assigneeId: 'bia', assignee: 'bia', awaitingBy: { uid: 'bia', name: 'bia' }, awaitingAt: new Date() })
    await task('t5', { assigneeId: 'bia', assignee: 'bia', done: true })
    await task('t6', { assigneeId: 'cho', assignee: 'cho', awaitingBy: { uid: 'cho', name: 'cho' }, awaitingAt: new Date() })
    await task('t11', { assigneeId: 'bia', assignee: 'bia', done: true })
  })
  const as = (uid) => env.authenticatedContext(uid).firestore()
  const [ana, bia, cho, dan, zed] = ['ana', 'bia', 'cho', 'dan', 'zed'].map(as)
  const t = (db, id) => doc(db, 'circles', 'c1', 'tasks', id)
  const report = (uid) => ({ awaitingBy: { uid, name: uid }, awaitingAt: serverTimestamp() })

  // ─── Concluir ───
  await check('quem tem concluir-tarefas conclui', true, () => updateDoc(t(ana, 't1'), { done: true, awaitingBy: deleteField(), awaitingAt: deleteField() }))
  await check('quem concluir-tarefas sem editar tambem conclui', true, () => updateDoc(t(dan, 't2'), { done: true }))
  await check('quem so edita a rotina nao conclui', false, () => updateDoc(t(bia, 't4'), { done: true }))
  await check('quem so ve a rotina nao conclui', false, () => updateDoc(t(cho, 't6'), { done: true }))
  await check('quem e de fora nao conclui', false, () => updateDoc(t(zed, 't4'), { done: true }))
  await check('quem conclui desmarca a conclusao', true, () => updateDoc(t(ana, 't5'), { done: false }))
  await check('quem so edita a rotina nao desmarca', false, () => updateDoc(t(bia, 't1'), { done: false }))

  // ─── Editar sem tocar na conclusao ───
  await check('quem edita a rotina muda o horario', true, () => updateDoc(t(bia, 't4'), { time: '10:00' }))
  await check('horario e conclusao juntos: recusado a quem so edita', false, () => updateDoc(t(bia, 't4'), { time: '11:00', done: true }))
  await check('quem so conclui nao edita o horario', false, () => updateDoc(t(dan, 't4'), { time: '12:00' }))

  // ─── A pessoa responsavel avisa que fez ───
  await admin(async (db) => setDoc(doc(db, 'circles', 'c1', 'tasks', 't7'), { title: 't7', dayKey: '2026-11-12', time: '09:00', done: false, order: 0, assigneeId: 'bia', assignee: 'bia' }))
  await check('a responsavel avisa que fez', true, () => updateDoc(t(bia, 't7'), report('bia')))
  await admin(async (db) => setDoc(doc(db, 'circles', 'c1', 'tasks', 't8'), { title: 't8', dayKey: '2026-11-12', time: '09:00', done: false, order: 0, assigneeId: 'cho', assignee: 'cho' }))
  await check('quem so ve a rotina e responsavel e avisa', true, () => updateDoc(t(cho, 't8'), report('cho')))
  await admin(async (db) => setDoc(doc(db, 'circles', 'c1', 'tasks', 't9'), { title: 't9', dayKey: '2026-11-12', time: '09:00', done: false, order: 0, assigneeId: 'cho', assignee: 'cho' }))
  await check('quem nao e o responsavel nao avisa', false, () => updateDoc(t(bia, 't9'), report('bia')))
  await check('nao avisa em nome de outra pessoa', false, () => updateDoc(t(cho, 't9'), report('bia')))
  await check('nao avisa sobre tarefa ja concluida', false, () => updateDoc(t(bia, 't11'), report('bia')))
  await check('o aviso nao carrega outros campos', false, () => updateDoc(t(cho, 't9'), { ...report('cho'), time: '23:00' }))

  // ─── Confirmar, devolver e desfazer ───
  await check('o gestor confirma o aviso (conclui e limpa)', true, () => updateDoc(t(ana, 't3'), { done: true, awaitingBy: deleteField(), awaitingAt: deleteField() }))
  await check('o gestor devolve a tarefa a pendente (apaga o aviso)', true, () => updateDoc(t(ana, 't6'), { awaitingBy: deleteField(), awaitingAt: deleteField() }))
  await check('quem avisou desfaz o proprio aviso', true, () => updateDoc(t(bia, 't4'), { awaitingBy: deleteField(), awaitingAt: deleteField() }))
  await admin(async (db) => setDoc(doc(db, 'circles', 'c1', 'tasks', 't10'), { title: 't10', dayKey: '2026-11-12', time: '09:00', done: false, order: 0, assigneeId: 'bia', assignee: 'bia', awaitingBy: { uid: 'bia', name: 'bia' }, awaitingAt: new Date() }))
  await check('outra pessoa sem concluir-tarefas nao desfaz o aviso', false, () => updateDoc(t(cho, 't10'), { awaitingBy: deleteField(), awaitingAt: deleteField() }))

  // ─── Criar tarefa ───
  const newTask = (over = {}) => ({ title: 'n', dayKey: '2026-11-12', time: '09:00', done: false, order: 1, ...over })
  await check('quem edita a rotina cria tarefa pendente', true, () => addDoc(collection(bia, 'circles', 'c1', 'tasks'), newTask()))
  await check('nao cria tarefa ja concluida', false, () => addDoc(collection(bia, 'circles', 'c1', 'tasks'), newTask({ done: true })))
  await check('nao cria tarefa ja com aviso', false, () => addDoc(collection(bia, 'circles', 'c1', 'tasks'), newTask({ awaitingBy: { uid: 'bia', name: 'bia' } })))

  // ─── Tarefa que se repete: uma tarefa por dia, criadas (e apagadas) juntas num lote ───
  const series = (db, count, over = (i) => ({})) => {
    const batch = writeBatch(db)
    const refs = []
    for (let i = 0; i < count; i++) {
      const ref = doc(collection(db, 'circles', 'c1', 'tasks'))
      refs.push(ref)
      batch.set(ref, newTask({ seriesId: 'serie1', recurrence: { freq: 'daily', weeks: 2 }, dayKey: `2026-12-${String(2 + i).padStart(2, '0')}`, ...over(i) }))
    }
    return { batch, refs }
  }
  await check('quem edita a rotina cria uma serie de tarefas num lote', true, () => series(bia, 14).batch.commit())
  await check('uma tarefa ja concluida no lote derruba o lote todo', false, () => series(bia, 3, (i) => (i === 1 ? { done: true } : {})).batch.commit())
  await check('quem so conclui tarefas nao cria a serie', false, () => series(dan, 3).batch.commit())
  const toDelete = series(bia, 3)
  await toDelete.batch.commit()
  const deletion = (db) => {
    const batch = writeBatch(db)
    toDelete.refs.forEach((ref) => batch.delete(doc(db, 'circles', 'c1', 'tasks', ref.id)))
    return batch.commit()
  }
  await check('quem so conclui tarefas nao apaga a serie', false, () => deletion(dan))
  await check('quem edita a rotina apaga o resto da serie num lote', true, () => deletion(bia))

  // ─── Circulo inativo: somente leitura ───
  await admin(async (db) => updateDoc(doc(db, 'circles', 'c1'), { status: 'inativo' }))
  await check('circulo inativo: ninguem conclui', false, () => updateDoc(t(ana, 't8'), { done: true }))
  await check('circulo inativo: ninguem avisa', false, () => updateDoc(t(cho, 't9'), report('cho')))
  await admin(async (db) => updateDoc(doc(db, 'circles', 'c1'), { status: 'ativo' }))
  await check('reativado: quem conclui volta a concluir', true, () => updateDoc(t(ana, 't8'), { done: true, awaitingBy: deleteField(), awaitingAt: deleteField() }))
})
