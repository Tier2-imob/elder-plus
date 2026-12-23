import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { deleteObject, getBytes, ref as storageRef, uploadBytes } from 'firebase/storage'

import {
  DOCUMENT_CATEGORIES,
  MAX_DOCUMENT_BYTES,
  safeFileName,
  type DocumentCategory,
  type DocumentFields,
} from '@/services/documents'

import { db, storage } from './config'
import { assertCanAdd, assertCanStore } from './usage'

/** circles/{circleId}/documents/{docId}: os metadados; o arquivo está em `storagePath` (Storage). */
export type DocumentDoc = DocumentFields & {
  id: string
  fileName: string
  contentType: string
  size: number
  storagePath: string
  uploadedBy: string
  createdAtMs: number
}

const docsOf = (circleId: string) => collection(db, 'circles', circleId, 'documents')

/** Documentos do círculo (a regra só deixa ler quem tem `ver-documentos`). */
export async function listDocuments(circleId: string): Promise<DocumentDoc[]> {
  const snap = await getDocs(query(docsOf(circleId), orderBy('createdAt', 'desc')))
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      title: data.title ?? '',
      category: (DOCUMENT_CATEGORIES as readonly string[]).includes(data.category) ? (data.category as DocumentCategory) : 'outro',
      docDate: data.docDate ?? null,
      fileName: data.fileName ?? '',
      contentType: data.contentType ?? '',
      size: data.size ?? 0,
      storagePath: data.storagePath ?? '',
      uploadedBy: data.uploadedBy ?? '',
      createdAtMs: (data.createdAt as Timestamp | null)?.toMillis() ?? Date.now(),
    }
  })
}

/**
 * Envia o arquivo para o Storage e cria o documento. O arquivo vai primeiro (a regra do Storage
 * confere a permissão); se o documento não puder ser criado, o arquivo enviado é removido, para não
 * sobrar arquivo órfão.
 */
export async function uploadDocument(
  circleId: string,
  uid: string,
  input: { fields: DocumentFields; localUri: string; fileName: string; contentType: string; size: number }
): Promise<DocumentDoc> {
  if (input.size > MAX_DOCUMENT_BYTES) throw new Error('document-too-large')
  await assertCanAdd(circleId, 'documents')
  await assertCanStore(circleId, input.size)
  const ref = doc(docsOf(circleId))
  const storagePath = `circles/${circleId}/documents/${ref.id}/${safeFileName(input.fileName)}`
  const fileRef = storageRef(storage, storagePath)

  const blob = await (await fetch(input.localUri)).blob()
  await uploadBytes(fileRef, blob, { contentType: input.contentType })

  const data = {
    title: input.fields.title.trim(),
    category: input.fields.category,
    docDate: input.fields.docDate,
    fileName: safeFileName(input.fileName),
    contentType: input.contentType,
    size: blob.size,
    storagePath,
    uploadedBy: uid,
    createdAt: serverTimestamp(),
  }
  try {
    await setDoc(ref, data)
  } catch (e) {
    await deleteObject(fileRef).catch(() => undefined)
    throw e
  }
  return { id: ref.id, ...input.fields, title: data.title, fileName: data.fileName, contentType: data.contentType, size: data.size, storagePath, uploadedBy: uid, createdAtMs: Date.now() }
}

/** Título, categoria e data podem ser corrigidos; o arquivo, não (exclua e envie outro). */
export async function updateDocumentFields(circleId: string, docId: string, fields: DocumentFields): Promise<void> {
  await updateDoc(doc(docsOf(circleId), docId), {
    title: fields.title.trim(),
    category: fields.category,
    docDate: fields.docDate,
  })
}

/** Exclui o arquivo e o documento. Sem o arquivo apagado o documento fica (e dá para tentar de novo). */
export async function removeDocument(circleId: string, document: Pick<DocumentDoc, 'id' | 'storagePath'>): Promise<void> {
  try {
    await deleteObject(storageRef(storage, document.storagePath))
  } catch (e) {
    // Arquivo já inexistente não impede apagar o documento.
    if ((e as { code?: string }).code !== 'storage/object-not-found') throw e
  }
  await deleteDoc(doc(docsOf(circleId), document.id))
}

/**
 * Baixa o arquivo pelo SDK (com o login do usuário, passando pela regra do Storage). Não se usa
 * link de download: ele traz um token que vale para quem o tiver, fora das regras.
 */
export async function downloadDocument(document: Pick<DocumentDoc, 'storagePath'>): Promise<Uint8Array> {
  return new Uint8Array(await getBytes(storageRef(storage, document.storagePath), MAX_DOCUMENT_BYTES))
}

/** Exclusão definitiva do círculo: apaga todos os arquivos do prontuário (e os documentos). */
export async function deleteAllDocuments(circleId: string): Promise<void> {
  const snap = await getDocs(docsOf(circleId))
  for (const d of snap.docs) {
    await removeDocument(circleId, { id: d.id, storagePath: d.data().storagePath ?? '' })
  }
}
