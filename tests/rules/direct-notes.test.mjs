// Recados direcionados: circles/{id}/directNotes. So o autor e o destinatario leem; o destinatario tem de
// ser outro membro ativo; nao se edita; autor ou destinatario apaga. Tambem: o marcador de "visto".
import { addDoc, collection, deleteDoc, doc, getDocs, getDoc, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'

import { check, scenario, setup } from './helpers.mjs'

scenario('direct-notes', async () => {
  const env = await setup('direct-notes')
  const admin = async (fn) => {
    let out
    await env.withSecurityRulesDisabled(async (c) => { out = await fn(c.firestore()) })
    return out
  }

  await admin(async (db) => {
    for (const u of ['ana', 'bia', 'cho', 'pen', 'zed']) {
      await setDoc(doc(db, 'users', u), { name: u, role: 'family', roles: ['family'], termsVersion: '1.0', circleIds: u === 'zed' ? [] : ['c1'] })
    }
    await setDoc(doc(db, 'circles', 'c1'), { subject: { name: 'Dona Maria', uid: null }, createdBy: 'ana', memberCount: 3, emergencyCount: 0 })
    const member = (uid, role, permissions, status = 'ativo') => setDoc(doc(db, 'circles', 'c1', 'members', uid), { name: uid, role, permissions, status })
    await member('ana', 'admin', ['ver-rotina', 'editar-rotina', 'concluir-tarefas', 'gerenciar-membros'])
    await member('bia', 'familiar', ['ver-rotina', 'editar-rotina'])
    await member('cho', 'observador', ['ver-rotina'])
    await member('pen', 'familiar', ['ver-rotina'], 'pendente')
    const note = (id, from, to) => setDoc(doc(db, 'circles', 'c1', 'directNotes', id), { text: `para ${to}`, authorUid: from, authorName: from, toUid: to, toName: to, createdAt: new Date() })
    await note('d1', 'bia', 'cho')
    await note('d2', 'bia', 'cho')
    await note('d3', 'cho', 'ana')
  })
  const as = (uid) => env.authenticatedContext(uid).firestore()
  const [ana, bia, cho, pen, zed] = ['ana', 'bia', 'cho', 'pen', 'zed'].map(as)
  const col = (db) => collection(db, 'circles', 'c1', 'directNotes')
  const d = (db, id) => doc(db, 'circles', 'c1', 'directNotes', id)
  const fresh = (from, to, over = {}) => ({ text: 'Oi!', authorUid: from, authorName: from, toUid: to, toName: to, createdAt: serverTimestamp(), ...over })

  // ─── Ler: so o que e meu ───
  await check('o destinatario le os recados recebidos', true, () => getDocs(query(col(cho), where('toUid', '==', 'cho'))))
  await check('o autor le os recados enviados', true, () => getDocs(query(col(bia), where('authorUid', '==', 'bia'))))
  await check('um recado de outros dois nao e legivel', false, () => getDoc(d(ana, 'd1')))
  await check('nao se lista o que e de outros', false, () => getDocs(query(col(ana), where('toUid', '==', 'cho'))))
  await check('quem gerencia tambem nao le recado alheio', false, () => getDoc(d(ana, 'd2')))
  await check('quem esta pendente nao le', false, () => getDocs(query(col(pen), where('toUid', '==', 'pen'))))
  await check('quem e de fora nao le', false, () => getDocs(query(col(zed), where('toUid', '==', 'zed'))))

  // ─── Escrever ───
  await check('membro ativo manda recado a outro membro ativo', true, () => addDoc(col(bia), fresh('bia', 'cho')))
  await check('ate quem so ve a rotina manda', true, () => addDoc(col(cho), fresh('cho', 'bia')))
  await check('nao manda recado a si mesmo', false, () => addDoc(col(bia), fresh('bia', 'bia')))
  await check('nao manda a quem esta pendente', false, () => addDoc(col(bia), fresh('bia', 'pen')))
  await check('nao manda a quem nao e do circulo', false, () => addDoc(col(bia), fresh('bia', 'zed')))
  await check('quem esta pendente nao manda', false, () => addDoc(col(pen), fresh('pen', 'bia')))
  await check('nao escreve em nome de outro', false, () => addDoc(col(bia), fresh('cho', 'ana')))
  await check('recado vazio e recusado', false, () => addDoc(col(bia), fresh('bia', 'cho', { text: '' })))
  await check('recado acima de 500 caracteres e recusado', false, () => addDoc(col(bia), fresh('bia', 'cho', { text: 'a'.repeat(501) })))
  await check('campo extra e recusado', false, () => addDoc(col(bia), fresh('bia', 'cho', { pinned: true })))
  await check('destinatario que nao e um id e recusado', false, () => addDoc(col(bia), fresh('bia', 'cho', { toUid: 5 })))
  await check('a data tem de ser a do servidor', false, () => addDoc(col(bia), fresh('bia', 'cho', { createdAt: new Date(2020, 0, 1) })))
  await check('nome do destinatario muito longo e recusado', false, () => addDoc(col(bia), fresh('bia', 'cho', { toName: 'x'.repeat(81) })))

  // ─── Editar ───
  await check('um recado nao se edita', false, () => updateDoc(d(bia, 'd1'), { text: 'mudei' }))

  // ─── Apagar ───
  await check('o autor apaga o recado que enviou', true, () => deleteDoc(d(bia, 'd1')))
  await check('o destinatario apaga o recado que recebeu', true, () => deleteDoc(d(ana, 'd3')))
  await check('quem gerencia nao apaga recado alheio', false, () => deleteDoc(d(ana, 'd2')))

  // ─── Marcador de visto: cada um so mexe no seu ───
  const reads = (db, uid) => doc(db, 'users', uid, 'noteReads', 'c1')
  await check('grava o proprio marcador de visto', true, () => setDoc(reads(bia, 'bia'), { circle: serverTimestamp() }, { merge: true }))
  await check('le o proprio marcador de visto', true, () => getDoc(reads(bia, 'bia')))
  await check('nao mexe no marcador de outro', false, () => setDoc(reads(bia, 'cho'), { circle: serverTimestamp() }))
  await check('nao le o marcador de outro', false, () => getDoc(reads(bia, 'cho')))

  // ─── Circulo inativo: somente leitura ───
  await admin(async (db) => updateDoc(doc(db, 'circles', 'c1'), { status: 'inativo' }))
  await check('circulo inativo: continua lendo o que e seu', true, () => getDocs(query(col(cho), where('toUid', '==', 'cho'))))
  await check('circulo inativo: ninguem escreve', false, () => addDoc(col(bia), fresh('bia', 'cho')))
  // Autor e destinatário podem apagar mesmo inativo (exclusão de conta); quem é só pendente não.
  await check('circulo inativo: quem nao e autor nem destinatario nao apaga', false, () => deleteDoc(d(as('pen'), 'd2')))
  await admin(async (db) => updateDoc(doc(db, 'circles', 'c1'), { status: 'ativo' }))
  await check('reativado: o autor volta a apagar', true, () => deleteDoc(d(bia, 'd2')))
})
