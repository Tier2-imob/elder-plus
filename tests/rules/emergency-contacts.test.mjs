// Contatos de emergência da conta: users/{uid}/emergencyContacts. Só o próprio usuário lê e grava
// (cobertos pela regra das subcoleções do usuário); ninguém mais enxerga.
import { addDoc, collection, deleteDoc, doc, getDocs, setDoc, updateDoc } from 'firebase/firestore'

import { check, scenario, setup } from './helpers.mjs'

scenario('emergency-contacts', async () => {
  const env = await setup('emergency-contacts')
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    for (const u of ['ana', 'bia']) await setDoc(doc(db, 'users', u), { name: u, role: 'family', roles: ['family'], termsVersion: '1.0' })
    await setDoc(doc(db, 'users', 'ana', 'emergencyContacts', 'c1'), { name: 'Filha', phone: '11912345678', relation: 'Filha' })
  })
  const ana = env.authenticatedContext('ana').firestore()
  const bia = env.authenticatedContext('bia').firestore()
  const mine = (db) => collection(db, 'users', 'ana', 'emergencyContacts')

  await check('o usuario le os proprios contatos', true, () => getDocs(mine(ana)))
  await check('o usuario cadastra um contato', true, () => addDoc(mine(ana), { name: 'Vizinho', phone: '1133334444', relation: '' }))
  await check('o usuario edita um contato', true, () => updateDoc(doc(ana, 'users', 'ana', 'emergencyContacts', 'c1'), { name: 'Ana Souza' }))
  await check('o usuario exclui um contato', true, () => deleteDoc(doc(ana, 'users', 'ana', 'emergencyContacts', 'c1')))
  await check('outra pessoa nao le os contatos', false, () => getDocs(mine(bia)))
  await check('outra pessoa nao cadastra contato em nome de ninguem', false, () => addDoc(mine(bia), { name: 'X', phone: '11900000000', relation: '' }))
})
