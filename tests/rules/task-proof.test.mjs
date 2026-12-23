// Comprovante de conclusão de tarefa (foto ou PDF), exigido por quem criou a tarefa (`requireProof`).
//   Firestore: o responsável sem `concluir-tarefas` só avisa que fez COM o comprovante; desfazer ou devolver
//              apaga o comprovante; confirmar o mantém; edição comum não mexe em `requireProof`/`proof`.
//   Storage:   circles/{c}/tasks/{t}/proof/{nome}: só o responsável envia (se a tarefa exige); vê quem criou
//              a tarefa e quem conclui tarefas; PDF/JPG/PNG até 10 MB.
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteField, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage'

test('task-proof', async (t) => {
  const fsAddress = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').replace('0.0.0.0', '127.0.0.1')
  const stAddress = (process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? '127.0.0.1:9199').replace('0.0.0.0', '127.0.0.1')
  const [fsHost, fsPort] = fsAddress.split(':')
  const [stHost, stPort] = stAddress.split(':')
  const env = await initializeTestEnvironment({
    projectId: 'demo-elder',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8'), host: fsHost, port: Number(fsPort) },
    storage: { rules: readFileSync(new URL('../../storage.rules', import.meta.url), 'utf8'), host: stHost, port: Number(stPort) },
  })
  t.after(() => env.cleanup())

  const ALL = ['ver-rotina', 'editar-rotina', 'concluir-tarefas', 'ver-saude', 'editar-saude', 'gerenciar-membros']
  const baseTask = { title: 'x', dayKey: '2026-11-12', time: '09:00', done: false, order: 0 }

  // ana: gestora (conclui, edita). bia: criou as tarefas, edita a rotina, NÃO conclui. cho: responsável, só vê a
  // rotina. dan: responsável COM concluir-tarefas. eva: só vê a rotina, não é responsável nem criadora.
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    await setDoc(doc(db, 'circles', 'c1'), { subject: { name: 'Dona Maria', uid: null }, createdBy: 'ana', memberCount: 5, emergencyCount: 0 })
    const m = (uid, permissions) => setDoc(doc(db, 'circles', 'c1', 'members', uid), { name: uid, role: 'familiar', permissions, status: 'ativo' })
    await m('ana', ALL)
    await m('bia', ['ver-rotina', 'editar-rotina'])
    await m('cho', ['ver-rotina'])
    await m('dan', ['ver-rotina', 'concluir-tarefas'])
    await m('eva', ['ver-rotina'])
    const task = (id, extra = {}) => setDoc(doc(db, 'circles', 'c1', 'tasks', id), { ...baseTask, createdBy: { uid: 'bia', name: 'bia' }, ...extra })
    await task('p1', { assigneeId: 'cho', requireProof: true })
    await task('p2', { assigneeId: 'cho', requireProof: true })
    await task('p3', { assigneeId: 'cho' })
    await task('p4', { assigneeId: 'cho', requireProof: true })
    await task('p5', { assigneeId: 'dan', requireProof: true })
    await task('p6', { assigneeId: 'cho', requireProof: true })
  })

  const fs = (uid) => env.authenticatedContext(uid).firestore()
  const st = (uid) => (uid ? env.authenticatedContext(uid).storage() : env.unauthenticatedContext().storage())
  const tk = (uid, id) => doc(fs(uid), 'circles', 'c1', 'tasks', id)
  const file = (uid, path) => ref(st(uid), path)
  const pdf = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52])
  const pathOf = (taskId, name = 'comprovante.pdf') => `circles/c1/tasks/${taskId}/proof/${name}`
  const proofOf = (taskId, name = 'comprovante.pdf', extra = {}) => ({
    path: pathOf(taskId, name),
    fileName: name,
    contentType: 'application/pdf',
    size: 8,
    ...extra,
  })
  const report = (uid, proof) => ({ awaitingBy: { uid, name: uid }, awaitingAt: serverTimestamp(), ...(proof ? { proof } : {}) })

  const ok = (name, fn) => t.test(name, () => assertSucceeds(fn()))
  const no = (name, fn) => t.test(name, () => assertFails(fn()))

  // ─── Firestore: criar ───
  await no('criar tarefa já com comprovante anexado é recusado', () =>
    setDoc(doc(fs('bia'), 'circles', 'c1', 'tasks', 'n1'), { ...baseTask, createdBy: { uid: 'bia', name: 'bia' }, requireProof: true, proof: proofOf('n1') }))
  await no('requireProof precisa ser verdadeiro ou falso', () =>
    setDoc(doc(fs('bia'), 'circles', 'c1', 'tasks', 'n2'), { ...baseTask, createdBy: { uid: 'bia', name: 'bia' }, requireProof: 'sim' }))
  await ok('quem edita a rotina cria tarefa exigindo comprovante', () =>
    setDoc(doc(fs('bia'), 'circles', 'c1', 'tasks', 'n3'), { ...baseTask, createdBy: { uid: 'bia', name: 'bia' }, assigneeId: 'cho', requireProof: true }))

  // ─── Firestore: avisar que fez ───
  await no('com exigência, avisar sem comprovante é recusado', () => updateDoc(tk('cho', 'p1'), report('cho')))
  await no('comprovante de outra tarefa (caminho errado) é recusado', () => updateDoc(tk('cho', 'p1'), report('cho', proofOf('p2'))))
  await no('comprovante com tipo não aceito é recusado', () => updateDoc(tk('cho', 'p1'), report('cho', proofOf('p1', 'a.zip', { contentType: 'application/zip' }))))
  await no('comprovante maior que 10 MB é recusado', () => updateDoc(tk('cho', 'p1'), report('cho', proofOf('p1', 'a.pdf', { size: 10 * 1024 * 1024 + 1 }))))
  await no('comprovante com campo extra é recusado', () => updateDoc(tk('cho', 'p1'), report('cho', proofOf('p1', 'a.pdf', { extra: 1 }))))
  await ok('com exigência, avisar com comprovante vale', () => updateDoc(tk('cho', 'p1'), report('cho', proofOf('p1'))))
  await no('sem exigência, não se anexa comprovante', () => updateDoc(tk('cho', 'p3'), report('cho', proofOf('p3'))))
  await ok('sem exigência, avisar sem comprovante continua valendo', () => updateDoc(tk('cho', 'p3'), report('cho')))
  await no('quem não é o responsável não avisa com comprovante', () => updateDoc(tk('eva', 'p2'), report('eva', proofOf('p2'))))

  // ─── Firestore: editar não mexe na exigência nem no comprovante ───
  await no('quem edita a rotina não desliga a exigência', () => updateDoc(tk('bia', 'p4'), { requireProof: false }))
  await no('quem edita a rotina não grava comprovante', () => updateDoc(tk('bia', 'p4'), { proof: proofOf('p4') }))
  await ok('quem edita a rotina muda o horário normalmente', () => updateDoc(tk('bia', 'p4'), { time: '10:00' }))

  // ─── Firestore: confirmar, devolver, desfazer ───
  await ok('o gestor confirma e o comprovante fica na tarefa', () => updateDoc(tk('ana', 'p1'), { done: true, awaitingBy: deleteField(), awaitingAt: deleteField() }))
  await env.withSecurityRulesDisabled(async (c) => {
    await updateDoc(doc(c.firestore(), 'circles', 'c1', 'tasks', 'p2'), { ...report('cho', proofOf('p2')), awaitingAt: new Date() })
    await updateDoc(doc(c.firestore(), 'circles', 'c1', 'tasks', 'p6'), { ...report('cho', proofOf('p6')), awaitingAt: new Date() })
  })
  await ok('o gestor devolve e o comprovante é apagado', () => updateDoc(tk('ana', 'p2'), { awaitingBy: deleteField(), awaitingAt: deleteField(), proof: deleteField() }))
  await no('devolver mantendo o comprovante na tarefa é recusado ao responsável', () => updateDoc(tk('cho', 'p6'), { awaitingBy: deleteField(), awaitingAt: deleteField() }))
  await ok('o responsável desfaz o aviso e o comprovante sai junto', () => updateDoc(tk('cho', 'p6'), { awaitingBy: deleteField(), awaitingAt: deleteField(), proof: deleteField() }))

  // ─── Storage: enviar ───
  await ok('o responsável envia o comprovante de tarefa que exige', () => uploadBytes(file('cho', pathOf('p4')), pdf, { contentType: 'application/pdf' }))
  await no('não sobrescreve um comprovante existente', () => uploadBytes(file('cho', pathOf('p4')), pdf, { contentType: 'application/pdf' }))
  await no('quem não é o responsável não envia', () => uploadBytes(file('eva', pathOf('p5')), pdf, { contentType: 'application/pdf' }))
  await no('tarefa que não exige comprovante não recebe arquivo', () => uploadBytes(file('cho', pathOf('p3')), pdf, { contentType: 'application/pdf' }))
  await no('tipo não aceito é recusado', () => uploadBytes(file('dan', pathOf('p5', 'a.zip')), pdf, { contentType: 'application/zip' }))
  await no('arquivo maior que 10 MB é recusado', () => uploadBytes(file('dan', pathOf('p5', 'g.pdf')), new Uint8Array(10 * 1024 * 1024 + 1), { contentType: 'application/pdf' }))
  await no('sem login não envia', () => uploadBytes(file(null, pathOf('p5', 'z.pdf')), pdf, { contentType: 'application/pdf' }))
  await no('tarefa concluída não recebe comprovante', () => uploadBytes(file('cho', pathOf('p1', 'tarde.pdf')), pdf, { contentType: 'application/pdf' }))

  // ─── Storage: ver ───
  await ok('quem criou a tarefa vê o comprovante', () => getBytes(file('bia', pathOf('p4'))))
  await ok('quem conclui tarefas vê o comprovante', () => getBytes(file('ana', pathOf('p4'))))
  await no('outro membro não vê o comprovante', () => getBytes(file('eva', pathOf('p4'))))
  await no('sem login não vê o comprovante', () => getBytes(file(null, pathOf('p4'))))

  // ─── Storage: excluir ───
  await no('outro membro não exclui o comprovante', () => deleteObject(file('eva', pathOf('p4'))))
  await ok('o responsável exclui o próprio comprovante (desfazer o aviso)', () => deleteObject(file('cho', pathOf('p4'))))
  await ok('quem conclui tarefas exclui o comprovante', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await uploadBytes(ref(c.storage(), pathOf('p4', 'outro.pdf')), pdf, { contentType: 'application/pdf' })
    })
    await deleteObject(file('ana', pathOf('p4', 'outro.pdf')))
  })
})
