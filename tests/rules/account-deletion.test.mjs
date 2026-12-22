// Exclusão de conta: o perfil só se apaga sem círculos; o titular leva o próprio doc de membro junto com
// o círculo (e só assim); o autor apaga os próprios recados mesmo com o círculo inativo, e ninguém mais.
import { collection, deleteDoc, doc, getDocs, query, setDoc, where, writeBatch } from 'firebase/firestore'

import { check, scenario, setup } from './helpers.mjs'

scenario('account-deletion', async () => {
  const env = await setup('account-deletion')
  const admin = async (fn) => {
    let out
    await env.withSecurityRulesDisabled(async (c) => { out = await fn(c.firestore()) })
    return out
  }
  const ALL = ['ver-rotina', 'editar-rotina', 'ver-saude', 'editar-saude', 'emergencia', 'gerenciar-membros']

  await admin(async (db) => {
    // ana: com círculo; bia: já saiu de tudo; cho: membro comum; maria: titular com conta.
    await setDoc(doc(db, 'users', 'ana'), { name: 'ana', role: 'family', roles: ['family'], termsVersion: '1.0', circleIds: ['c1'] })
    await setDoc(doc(db, 'users', 'bia'), { name: 'bia', role: 'family', roles: ['family'], termsVersion: '1.0', circleIds: [] })
    await setDoc(doc(db, 'users', 'bia', 'emergencyContacts', 'e1'), { name: 'x', phone: '11999999999' })
    await setDoc(doc(db, 'users', 'bia', 'taskCategories', 'k1'), { label: 'x', color: '#000000' })
    await setDoc(doc(db, 'users', 'bia', 'noteReads', 'c1'), {})
    await setDoc(doc(db, 'users', 'old'), { name: 'old', role: 'family', termsVersion: '1.0', circleId: 'c1' })
    await setDoc(doc(db, 'users', 'maria'), { name: 'maria', role: 'elder', roles: ['elder'], termsVersion: '1.0', circleIds: ['c2'] })

    // c1 ATIVO (ana gerencia), c3 INATIVO (ana gerencia, cho é membro): recados de cho.
    await setDoc(doc(db, 'circles', 'c1'), { subject: { name: 'Dona Maria', uid: null }, createdBy: 'ana', memberCount: 2, emergencyCount: 0, status: 'ativo' })
    await setDoc(doc(db, 'circles', 'c3'), { subject: { name: 'Seu João', uid: null }, createdBy: 'ana', memberCount: 2, emergencyCount: 0, status: 'inativo' })
    for (const cid of ['c1', 'c3']) {
      await setDoc(doc(db, 'circles', cid, 'members', 'ana'), { name: 'ana', role: 'admin', permissions: ALL, status: 'ativo' })
      await setDoc(doc(db, 'circles', cid, 'members', 'cho'), { name: 'cho', role: 'familiar', permissions: ['ver-rotina'], status: 'ativo' })
      await setDoc(doc(db, 'circles', cid, 'notes', 'n-cho'), { text: 'oi', authorUid: 'cho', authorName: 'cho', createdAt: new Date() })
      await setDoc(doc(db, 'circles', cid, 'notes', 'n-ana'), { text: 'oi', authorUid: 'ana', authorName: 'ana', createdAt: new Date() })
      await setDoc(doc(db, 'circles', cid, 'directNotes', 'd-cho-ana'), { text: 'a', authorUid: 'cho', authorName: 'cho', toUid: 'ana', toName: 'ana', createdAt: new Date() })
      await setDoc(doc(db, 'circles', cid, 'directNotes', 'd-ana-cho'), { text: 'b', authorUid: 'ana', authorName: 'ana', toUid: 'cho', toName: 'cho', createdAt: new Date() })
    }

    // c2: titular com conta (maria) e uma gerente (ana).
    await setDoc(doc(db, 'circles', 'c2'), { subject: { name: 'Maria', uid: 'maria' }, createdBy: 'maria', memberCount: 1, emergencyCount: 0, status: 'ativo' })
    await setDoc(doc(db, 'circles', 'c2', 'members', 'maria'), { name: 'maria', role: 'titular', permissions: ALL, status: 'ativo', phone: '11999999999' })
  })
  const as = (uid) => env.authenticatedContext(uid).firestore()

  // ── users/{uid}: só apaga sem círculos ──
  await check('perfil com círculo: não apaga', false, () => deleteDoc(doc(as('ana'), 'users', 'ana')))
  await check('perfil com ponteiro legado (circleId): não apaga', false, () => deleteDoc(doc(as('old'), 'users', 'old')))
  await check('perfil de outra pessoa: não apaga', false, () => deleteDoc(doc(as('ana'), 'users', 'bia')))
  await check('contato de emergência do próprio: apaga', () => deleteDoc(doc(as('bia'), 'users', 'bia', 'emergencyContacts', 'e1')))
  await check('categoria do próprio: apaga', () => deleteDoc(doc(as('bia'), 'users', 'bia', 'taskCategories', 'k1')))
  await check('marcador de leitura do próprio: apaga', () => deleteDoc(doc(as('bia'), 'users', 'bia', 'noteReads', 'c1')))
  await check('perfil sem círculos: apaga', () => deleteDoc(doc(as('bia'), 'users', 'bia')))

  // ── titular: o doc de membro só sai junto com o círculo ──
  await check('titular não apaga o próprio doc de membro com o círculo de pé', false, () => deleteDoc(doc(as('maria'), 'circles', 'c2', 'members', 'maria')))
  await check('titular apaga o doc de membro no mesmo batch da exclusão do círculo', () => {
    const db = as('maria')
    const batch = writeBatch(db)
    batch.delete(doc(db, 'circles', 'c2', 'members', 'maria'))
    batch.delete(doc(db, 'circles', 'c2'))
    batch.update(doc(db, 'users', 'maria'), { circleIds: [] })
    return batch.commit()
  })
  await check('perfil do titular, sem círculos, apaga', () => deleteDoc(doc(as('maria'), 'users', 'maria')))

  // ── recados do autor ──
  for (const [cid, estado] of [['c1', 'ativo'], ['c3', 'inativo']]) {
    await check(`círculo ${estado}: autor apaga o próprio recado`, () => deleteDoc(doc(as('cho'), 'circles', cid, 'notes', 'n-cho')))
    await check(`círculo ${estado}: membro não apaga recado de outro`, false, () => deleteDoc(doc(as('cho'), 'circles', cid, 'notes', 'n-ana')))
    await check(`círculo ${estado}: autor apaga o recado direto que enviou`, () => deleteDoc(doc(as('cho'), 'circles', cid, 'directNotes', 'd-cho-ana')))
    await check(`círculo ${estado}: destinatário apaga o recado direto que recebeu`, () => deleteDoc(doc(as('cho'), 'circles', cid, 'directNotes', 'd-ana-cho')))
  }
  await check('círculo ativo: gerente apaga recado de outro membro', async () => {
    await admin((db) => setDoc(doc(db, 'circles', 'c1', 'notes', 'n-cho3'), { text: 'x', authorUid: 'cho', authorName: 'cho', createdAt: new Date() }))
    return deleteDoc(doc(as('ana'), 'circles', 'c1', 'notes', 'n-cho3'))
  })

  // O app apaga em consulta: só os recados do autor, sem erro de leitura.
  await check('consulta dos recados do autor é permitida', async () => {
    const snap = await getDocs(query(collection(as('cho'), 'circles', 'c1', 'notes'), where('authorUid', '==', 'cho')))
    return snap
  })
})
