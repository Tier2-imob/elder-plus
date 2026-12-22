// Mural de recados: circles/{id}/notes. Qualquer membro ativo le e escreve; so o autor ou quem gerencia
// os membros apaga; um recado nao se edita; circulo inativo e somente leitura.
import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'

import { check, scenario, setup } from './helpers.mjs'

scenario('notes', async () => {
  const env = await setup('notes')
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
    const note = (id, uid) => setDoc(doc(db, 'circles', 'c1', 'notes', id), { text: `recado ${id}`, authorUid: uid, authorName: uid, createdAt: new Date() })
    await note('n1', 'cho')
    await note('n2', 'cho')
    await note('n3', 'bia')
  })
  const as = (uid) => env.authenticatedContext(uid).firestore()
  const [ana, bia, cho, pen, zed] = ['ana', 'bia', 'cho', 'pen', 'zed'].map(as)
  const notes = (db) => collection(db, 'circles', 'c1', 'notes')
  const n = (db, id) => doc(db, 'circles', 'c1', 'notes', id)
  const fresh = (uid, over = {}) => ({ text: 'Oi!', authorUid: uid, authorName: uid, createdAt: serverTimestamp(), ...over })

  // ─── Ler ───
  await check('membro ativo le o mural', true, () => getDocs(notes(bia)))
  await check('quem so ve a rotina tambem le o mural', true, () => getDocs(notes(cho)))
  await check('quem esta pendente nao le o mural', false, () => getDocs(notes(pen)))
  await check('quem e de fora nao le o mural', false, () => getDocs(notes(zed)))

  // ─── Escrever ───
  await check('membro ativo escreve um recado', true, () => addDoc(notes(bia), fresh('bia')))
  await check('ate quem so ve a rotina escreve', true, () => addDoc(notes(cho), fresh('cho')))
  await check('quem esta pendente nao escreve', false, () => addDoc(notes(pen), fresh('pen')))
  await check('nao escreve em nome de outro', false, () => addDoc(notes(bia), fresh('cho')))
  await check('recado vazio e recusado', false, () => addDoc(notes(bia), fresh('bia', { text: '' })))
  await check('recado acima de 500 caracteres e recusado', false, () => addDoc(notes(bia), fresh('bia', { text: 'a'.repeat(501) })))
  await check('recado de exatamente 500 caracteres passa', true, () => addDoc(notes(bia), fresh('bia', { text: 'a'.repeat(500) })))
  await check('campo extra e recusado', false, () => addDoc(notes(bia), fresh('bia', { pinned: true })))
  await check('a data tem de ser a do servidor', false, () => addDoc(notes(bia), fresh('bia', { createdAt: new Date(2020, 0, 1) })))
  await check('nome do autor muito longo e recusado', false, () => addDoc(notes(bia), fresh('bia', { authorName: 'x'.repeat(81) })))

  // ─── Editar ───
  await check('um recado nao se edita, nem pelo autor', false, () => updateDoc(n(cho, 'n1'), { text: 'mudei' }))

  // ─── Apagar ───
  await check('o autor apaga o proprio recado', true, () => deleteDoc(n(cho, 'n1')))
  await check('outro membro nao apaga o recado alheio', false, () => deleteDoc(n(bia, 'n2')))
  await check('quem gerencia apaga o recado de qualquer um', true, () => deleteDoc(n(ana, 'n2')))

  // ─── Circulo inativo: somente leitura ───
  await admin(async (db) => updateDoc(doc(db, 'circles', 'c1'), { status: 'inativo' }))
  await check('circulo inativo: o mural continua legivel', true, () => getDocs(notes(bia)))
  await check('circulo inativo: ninguem escreve', false, () => addDoc(notes(bia), fresh('bia')))
  // O autor pode apagar o próprio recado mesmo inativo (exclusão de conta; ver account-deletion.test.mjs); os demais não.
  await check('circulo inativo: quem nao e o autor nao apaga', false, () => deleteDoc(n(cho, 'n3')))
  await admin(async (db) => updateDoc(doc(db, 'circles', 'c1'), { status: 'ativo' }))
  await check('reativado: o autor volta a apagar o proprio recado', true, () => deleteDoc(n(bia, 'n3')))
})
