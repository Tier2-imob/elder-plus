// Arquivos do prontuário no Storage: circles/{id}/documents/{docId}/{nome}. As permissões vêm do
// Firestore (membro ativo com `ver-documentos` baixa; `editar-documentos` envia e exclui, em círculo
// ativo; PDF/JPG/PNG de até 10 MB). Tudo fora desse caminho é negado.
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc } from 'firebase/firestore'
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage'

test('documents-storage', async (t) => {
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

  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    await setDoc(doc(db, 'circles', 'c1'), { subject: { name: 'Dona Maria', uid: null }, createdBy: 'ana' })
    const m = (uid, permissions, status = 'ativo') =>
      setDoc(doc(db, 'circles', 'c1', 'members', uid), { name: uid, role: 'familiar', permissions, status })
    await m('ana', ['ver-documentos', 'editar-documentos', 'gerenciar-membros'])
    await m('bia', ['ver-rotina', 'ver-saude'])
    await m('cho', ['ver-documentos'])
    await m('dan', ['ver-documentos', 'editar-documentos'], 'pendente')
  })

  const st = (uid) => (uid ? env.authenticatedContext(uid).storage() : env.unauthenticatedContext().storage())
  const file = (storage, path) => ref(storage, path)
  const pdf = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52])
  const path = 'circles/c1/documents/d1/exame.pdf'

  const ok = (name, fn) => t.test(name, () => assertSucceeds(fn()))
  const no = (name, fn) => t.test(name, () => assertFails(fn()))

  await ok('quem edita documentos envia um PDF', () => uploadBytes(file(st('ana'), path), pdf, { contentType: 'application/pdf' }))
  await no('não sobrescreve um arquivo existente', () => uploadBytes(file(st('ana'), path), pdf, { contentType: 'application/pdf' }))
  await no('quem só vê documentos não envia', () => uploadBytes(file(st('cho'), 'circles/c1/documents/d2/x.pdf'), pdf, { contentType: 'application/pdf' }))
  await no('quem não tem permissão não envia', () => uploadBytes(file(st('bia'), 'circles/c1/documents/d2/x.pdf'), pdf, { contentType: 'application/pdf' }))
  await no('membro pendente não envia', () => uploadBytes(file(st('dan'), 'circles/c1/documents/d2/x.pdf'), pdf, { contentType: 'application/pdf' }))
  await no('sem login não envia', () => uploadBytes(file(st(null), 'circles/c1/documents/d2/x.pdf'), pdf, { contentType: 'application/pdf' }))
  await no('tipo não aceito é recusado', () => uploadBytes(file(st('ana'), 'circles/c1/documents/d3/x.zip'), pdf, { contentType: 'application/zip' }))
  await no('arquivo maior que 10 MB é recusado', () =>
    uploadBytes(file(st('ana'), 'circles/c1/documents/d4/grande.pdf'), new Uint8Array(10 * 1024 * 1024 + 1), { contentType: 'application/pdf' }))
  await no('caminho fora do padrão é recusado', () => uploadBytes(file(st('ana'), 'circles/c1/outros/x.pdf'), pdf, { contentType: 'application/pdf' }))

  await ok('quem vê documentos baixa', () => getBytes(file(st('cho'), path)))
  await no('quem não vê documentos não baixa', () => getBytes(file(st('bia'), path)))
  await no('membro pendente não baixa', () => getBytes(file(st('dan'), path)))
  await no('sem login não baixa', () => getBytes(file(st(null), path)))

  await no('quem só vê não exclui', () => deleteObject(file(st('cho'), path)))

  // Círculo inativo: somente leitura (nada novo entra).
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'circles', 'c1'), { subject: { name: 'Dona Maria', uid: null }, createdBy: 'ana', status: 'inativo' })
  })
  await no('círculo inativo: não envia', () => uploadBytes(file(st('ana'), 'circles/c1/documents/d5/x.pdf'), pdf, { contentType: 'application/pdf' }))
  await ok('círculo inativo: ainda baixa', () => getBytes(file(st('cho'), path)))

  await ok('quem edita documentos exclui', () => deleteObject(file(st('ana'), path)))
})
