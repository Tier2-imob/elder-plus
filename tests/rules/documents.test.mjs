// Prontuário: circles/{id}/documents/{docId} (metadados; o arquivo fica no Storage). Ver exige
// `ver-documentos`; enviar/excluir exige `editar-documentos` em círculo ativo; depois de criado só
// título, categoria e data mudam; o caminho do arquivo tem de ser deste círculo e deste documento.
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'

import { check, scenario, setup } from './helpers.mjs'

scenario('documents', async () => {
  const env = await setup('documents')
  const admin = async (fn) => {
    let out
    await env.withSecurityRulesDisabled(async (c) => { out = await fn(c.firestore()) })
    return out
  }

  await admin(async (db) => {
    for (const u of ['ana', 'bia', 'cho', 'dan', 'zed']) {
      await setDoc(doc(db, 'users', u), { name: u, role: 'family', roles: ['family'], termsVersion: '1.0', circleIds: u === 'zed' ? [] : ['c1'] })
    }
    await setDoc(doc(db, 'circles', 'c1'), { subject: { name: 'Dona Maria', uid: null }, createdBy: 'ana', memberCount: 4, emergencyCount: 0 })
    const m = (uid, role, permissions, status = 'ativo') =>
      setDoc(doc(db, 'circles', 'c1', 'members', uid), { name: uid, role, permissions, status })
    await m('ana', 'admin', ['ver-rotina', 'ver-saude', 'editar-saude', 'ver-documentos', 'editar-documentos', 'gerenciar-membros'])
    await m('bia', 'familiar', ['ver-rotina', 'ver-saude'])
    await m('cho', 'profissional', ['ver-saude', 'ver-documentos'])
    await m('dan', 'familiar', ['ver-documentos', 'editar-documentos'], 'pendente')
  })
  const as = (uid) => env.authenticatedContext(uid).firestore()
  const [ana, bia, cho, dan, zed] = ['ana', 'bia', 'cho', 'dan', 'zed'].map(as)
  const ref = (db, id) => doc(db, 'circles', 'c1', 'documents', id)
  const fields = (id, over = {}) => ({
    title: 'Hemograma',
    category: 'exame',
    docDate: '2026-03-10',
    fileName: 'hemograma.pdf',
    contentType: 'application/pdf',
    size: 120000,
    storagePath: `circles/c1/documents/${id}/hemograma.pdf`,
    uploadedBy: 'ana',
    createdAt: serverTimestamp(),
    ...over,
  })

  await check('quem edita documentos cria um documento', true, () => setDoc(ref(ana, 'd1'), fields('d1')))
  await check('data é opcional', true, () => setDoc(ref(ana, 'd2'), fields('d2', { docDate: null })))
  await check('quem só vê documentos não cria', false, () => setDoc(ref(cho, 'd3'), fields('d3', { uploadedBy: 'cho' })))
  await check('quem não tem permissão de documentos não cria', false, () => setDoc(ref(bia, 'd3'), fields('d3', { uploadedBy: 'bia' })))
  await check('membro pendente não cria', false, () => setDoc(ref(dan, 'd3'), fields('d3', { uploadedBy: 'dan' })))
  await check('uploadedBy tem de ser quem envia', false, () => setDoc(ref(ana, 'd4'), fields('d4', { uploadedBy: 'bia' })))
  await check('caminho do arquivo tem de ser deste documento', false, () => setDoc(ref(ana, 'd5'), fields('d5', { storagePath: 'circles/c1/documents/outro/x.pdf' })))
  await check('caminho de outro círculo é recusado', false, () => setDoc(ref(ana, 'd5'), fields('d5', { storagePath: 'circles/c2/documents/d5/x.pdf' })))
  await check('categoria desconhecida é recusada', false, () => setDoc(ref(ana, 'd6'), fields('d6', { category: 'segredo' })))
  await check('tipo de arquivo não aceito é recusado', false, () => setDoc(ref(ana, 'd7'), fields('d7', { contentType: 'application/zip' })))
  await check('arquivo maior que 10 MB é recusado', false, () => setDoc(ref(ana, 'd8'), fields('d8', { size: 10485761 })))
  await check('título curto demais é recusado', false, () => setDoc(ref(ana, 'd9'), fields('d9', { title: 'a' })))
  await check('campo extra é recusado', false, () => setDoc(ref(ana, 'd10'), fields('d10', { extra: 1 })))
  await check('data malformada é recusada', false, () => setDoc(ref(ana, 'd11'), fields('d11', { docDate: '10/03/2026' })))
  await check('createdAt tem de ser o horário do servidor', false, () => setDoc(ref(ana, 'd12'), fields('d12', { createdAt: new Date('2020-01-01') })))

  await check('quem vê documentos lê a lista', true, () => getDocs(collection(cho, 'circles', 'c1', 'documents')))
  await check('quem vê documentos lê um documento', true, () => getDoc(ref(cho, 'd1')))
  await check('quem não vê documentos não lê a lista', false, () => getDocs(collection(bia, 'circles', 'c1', 'documents')))
  await check('quem não é do círculo não lê', false, () => getDoc(ref(zed, 'd1')))
  await check('membro pendente não lê', false, () => getDoc(ref(dan, 'd1')))

  await check('edita título, categoria e data', true, () => updateDoc(ref(ana, 'd1'), { title: 'Hemograma completo', category: 'laudo', docDate: '2026-03-11' }))
  await check('não troca o arquivo por update', false, () => updateDoc(ref(ana, 'd1'), { storagePath: 'circles/c1/documents/d1/outro.pdf' }))
  await check('não troca o tamanho por update', false, () => updateDoc(ref(ana, 'd1'), { size: 5 }))
  await check('quem só vê documentos não edita', false, () => updateDoc(ref(cho, 'd1'), { title: 'Outro título' }))
  await check('quem só vê documentos não exclui', false, () => deleteDoc(ref(cho, 'd1')))

  await check('quem edita documentos exclui', true, () => deleteDoc(ref(ana, 'd2')))

  // Círculo inativo: somente leitura (a exclusão definitiva é conferida em delete-circle).
  await admin(async (db) => updateDoc(doc(db, 'circles', 'c1'), { status: 'inativo' }))
  await check('círculo inativo: ninguém cria', false, () => setDoc(ref(ana, 'n1'), fields('n1')))
  await check('círculo inativo: ninguém edita', false, () => updateDoc(ref(ana, 'd1'), { title: 'Mudou' }))
  await check('círculo inativo: quem só vê não exclui', false, () => deleteDoc(ref(cho, 'd1')))
  // Exclusão definitiva: quem gerencia (titular nominal) apaga os dados do círculo inativo.
  await check('círculo inativo: quem gerencia exclui (exclusão definitiva)', true, () => deleteDoc(ref(ana, 'd1')))
  await check('círculo inativo: ainda lê', true, () => getDocs(collection(cho, 'circles', 'c1', 'documents')))
})
