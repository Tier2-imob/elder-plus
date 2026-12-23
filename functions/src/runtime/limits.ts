import { AggregateField, FieldValue, getFirestore, type DocumentReference } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'

import { exceedsCount, exceedsStorage, USAGE_LIMITS, type CountKind } from '../../../src/services/circle-limits.ts'

const coll = (circleId: string, name: string) => getFirestore().collection(`circles/${circleId}/${name}`)

/** Quantos documentos há na coleção do círculo (consulta de contagem: barata, não lê os documentos). */
export async function countOf(circleId: string, kind: CountKind): Promise<number> {
  return (await coll(circleId, kind).count().get()).data().count
}

/** Bytes de arquivos do círculo: documentos do prontuário + comprovantes de tarefas. */
export async function usedBytes(circleId: string): Promise<number> {
  const [docs, proofs] = await Promise.all([
    coll(circleId, 'documents').aggregate({ total: AggregateField.sum('size') }).get(),
    coll(circleId, 'tasks').aggregate({ total: AggregateField.sum('proof.size') }).get(),
  ])
  return (docs.data().total ?? 0) + (proofs.data().total ?? 0)
}

/** O círculo passou do teto de itens de `kind`? (A contagem já inclui o item recém-criado.) */
export async function overCount(circleId: string, kind: CountKind): Promise<boolean> {
  return exceedsCount(kind, await countOf(circleId, kind), 0)
}

/** O círculo passou do teto de arquivos? (O arquivo recém-enviado já está na soma.) */
export async function overStorage(circleId: string): Promise<boolean> {
  return exceedsStorage(await usedBytes(circleId), 0)
}

/** Apaga um arquivo do Storage; arquivo que já não existe não é erro. */
export async function deleteFile(path: string): Promise<void> {
  await getStorage().bucket().file(path).delete({ ignoreNotFound: true })
}

/** Remove o documento que passou do limite. */
export async function trim(ref: DocumentReference, why: string): Promise<void> {
  console.warn('limites: removendo item acima do teto', ref.path, why)
  await ref.delete()
}

/** Tira o comprovante (e o aviso de "feita" que dependia dele) de uma tarefa que passou do limite de arquivos. */
export async function trimProof(ref: DocumentReference, path: string): Promise<void> {
  console.warn('limites: removendo comprovante acima do teto', ref.path)
  await deleteFile(path)
  await ref.update({ proof: FieldValue.delete(), awaitingBy: FieldValue.delete(), awaitingAt: FieldValue.delete() })
}

export { USAGE_LIMITS }
