// Perfis ligados e desligados (users/{uid}.inactiveRoles) e perfil em uso (activeRole): só se desliga um
// perfil que a conta tem, ao menos um fica ligado, o perfil em uso está ligado, e um perfil desligado
// não cria nem entra em círculos (o círculo "para mim" exige o perfil Idoso LIGADO).
import { collection, deleteField, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'

import { check, scenario, setup } from './helpers.mjs'

scenario('profile-state', async () => {
  const env = await setup('profile-state')
  const admin = async (fn) => {
    let out
    await env.withSecurityRulesDisabled(async (c) => { out = await fn(c.firestore()) })
    return out
  }
  const FIVE = ['ver-rotina', 'editar-rotina', 'concluir-tarefas', 'ver-saude', 'editar-saude', 'gerenciar-membros']
  const ctx = (u) => env.authenticatedContext(u).firestore()

  await admin(async (db) => {
    const user = (uid, roles, extra = {}) =>
      setDoc(doc(db, 'users', uid), { name: uid, role: roles[0], roles, termsVersion: '1.0', circleIds: [], ...extra })
    await user('ana', ['elder', 'family'])
    await user('solo', ['family'])
    await user('off', ['elder', 'family'], { inactiveRoles: ['elder'], activeRole: 'family' })
    await user('fam', ['elder', 'family'], { inactiveRoles: ['family'] })
  })
  const u = (uid, changes) => updateDoc(doc(ctx(uid), 'users', uid), changes)

  // ─── Perfil em uso ───
  await check('escolhe um perfil que tem como perfil em uso', true, () => u('ana', { activeRole: 'elder' }))
  await check('perfil em uso que a conta nao tem e recusado', false, () => u('solo', { activeRole: 'elder' }))
  await check('perfil em uso inventado e recusado', false, () => u('ana', { activeRole: 'partner' }))

  // ─── Desligar e ligar ───
  await check('desliga um perfil (e o em uso passa ao outro)', true, () => u('ana', { inactiveRoles: ['family'], activeRole: 'elder' }))
  await check('nao escolhe como em uso um perfil desligado', false, () => u('ana', { activeRole: 'family' }))
  await check('nao desliga os dois perfis', false, () => u('ana', { inactiveRoles: ['elder', 'family'] }))
  await check('liga o perfil de volta', true, () => u('ana', { inactiveRoles: [] }))
  await check('nao desliga um perfil que a conta nao tem', false, () => u('solo', { inactiveRoles: ['elder'] }))
  await check('nao desliga o unico perfil', false, () => u('solo', { inactiveRoles: ['family'] }))
  await check('inactiveRoles precisa ser uma lista', false, () => u('ana', { inactiveRoles: 'family' }))
  await check('o perfil em uso pode ser apagado (volta ao primeiro ligado)', true, () => u('ana', { activeRole: deleteField() }))
  await check('outros campos continuam protegidos', false, () => u('ana', { termsVersion: '9.9' }))

  // ─── Perfil desligado nao cria circulo ───
  // Mirrors circles.createCircle: person + circle + member + users.circleIds.
  function createCircle(uid, { forSelf, name = 'Pessoa' }) {
    const db = ctx(uid)
    const circle = doc(collection(db, 'circles'))
    const person = doc(collection(db, 'persons'))
    const subject = { name: forSelf ? uid : name, uid: forSelf ? uid : null }
    const batch = writeBatch(db)
    batch.set(person, { name: subject.name, uid: subject.uid, circleId: circle.id, createdBy: uid, createdAt: serverTimestamp() })
    batch.set(circle, { subject, subjectId: person.id, createdBy: uid, createdAt: serverTimestamp(), memberCount: 1, emergencyCount: 0, consent: { by: uid, at: serverTimestamp(), version: '1.0' } })
    batch.set(doc(db, 'circles', circle.id, 'members', uid), { name: uid, role: forSelf ? 'titular' : 'admin', label: null, permissions: FIVE, status: 'ativo', phone: null, invitedBy: null, inviteCode: null, joinedAt: serverTimestamp(), lastAccess: serverTimestamp(), consent: { at: serverTimestamp(), version: '1.0' } })
    batch.update(doc(db, 'users', uid), { circleIds: [circle.id], circleId: deleteField() })
    return batch.commit()
  }
  await check('com o perfil Idoso desligado, nao cria circulo "para mim"', false, () => createCircle('off', { forSelf: true }))
  await check('com o perfil Idoso ligado, cria circulo "para mim"', true, () => createCircle('fam', { forSelf: true }))
  await check('com o perfil Idoso desligado, ainda cria circulo para outra pessoa pelo Familia', true, () => createCircle('off', { forSelf: false, name: 'Pai' }))
})
