import { collection, getAggregateFromServer, getCountFromServer, sum } from 'firebase/firestore'

import {
  exceedsCount,
  exceedsStorage,
  limitError,
  type CountKind,
} from '@/services/circle-limits'

import { db } from './config'

const coll = (circleId: string, name: string) => collection(db, 'circles', circleId, name)

/**
 * Confere, ANTES de criar, se o círculo comporta mais `adding` itens de `kind`. Lança um erro de limite
 * (com mensagem clara para a tela) quando não comporta. Se a contagem não puder ser feita (sem rede,
 * sem permissão de leitura), NÃO bloqueia: quem garante o teto de fato são as Cloud Functions.
 */
export async function assertCanAdd(circleId: string, kind: CountKind, adding = 1): Promise<void> {
  let current: number
  try {
    current = (await getCountFromServer(coll(circleId, kind))).data().count
  } catch (e) {
    console.warn('count failed (limite não conferido aqui)', e)
    return
  }
  if (exceedsCount(kind, current, adding)) throw limitError(kind)
}

/** Bytes de arquivos do círculo: documentos do prontuário + comprovantes de tarefas. */
export async function usedStorageBytes(circleId: string): Promise<number> {
  const [docs, proofs] = await Promise.all([
    getAggregateFromServer(coll(circleId, 'documents'), { total: sum('size') }),
    getAggregateFromServer(coll(circleId, 'tasks'), { total: sum('proof.size') }),
  ])
  return (docs.data().total ?? 0) + (proofs.data().total ?? 0)
}

/** Como `assertCanAdd`, para arquivos: o círculo comporta mais `bytes` de armazenamento? */
export async function assertCanStore(circleId: string, bytes: number): Promise<void> {
  let used: number
  try {
    used = await usedStorageBytes(circleId)
  } catch (e) {
    console.warn('storage usage failed (limite não conferido aqui)', e)
    return
  }
  if (exceedsStorage(used, bytes)) throw limitError('storage')
}
