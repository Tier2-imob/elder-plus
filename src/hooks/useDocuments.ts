import { useCallback, useEffect, useState } from 'react'

import * as documents from '@/services/firebase/documents'
import type { DocumentDoc } from '@/services/firebase/documents'
import { sortDocuments, type DocumentFields } from '@/services/documents'

/**
 * Documentos do prontuário do círculo. `circleId` fica indefinido enquanto o círculo não está pronto
 * ou o membro não tem `ver-documentos` (a regra negaria a leitura). Enviar/atualizar/excluir
 * rejeitam em caso de falha, para o formulário mostrar o erro.
 */
export function useDocuments(circleId: string | undefined, uid: string | undefined) {
  const [docs, setDocs] = useState<DocumentDoc[]>([])
  const [loading, setLoading] = useState(circleId !== undefined)
  const [error, setError] = useState<string | undefined>(undefined)

  // Zera durante o render quando o círculo muda (mesmo padrão de useHealthCards).
  const [loadedFor, setLoadedFor] = useState(circleId)
  if (loadedFor !== circleId) {
    setLoadedFor(circleId)
    setDocs([])
    setError(undefined)
    setLoading(circleId !== undefined)
  }

  useEffect(() => {
    if (!circleId) return
    let active = true
    documents
      .listDocuments(circleId)
      .then((loaded) => {
        if (active) setDocs(loaded)
      })
      .catch((e) => {
        console.warn('listDocuments failed', e)
        if (active) setError('Não foi possível carregar os documentos.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [circleId])

  const upload = useCallback(
    async (input: { fields: DocumentFields; localUri: string; fileName: string; contentType: string; size: number }) => {
      if (!circleId || !uid) throw new Error('No circle')
      const created = await documents.uploadDocument(circleId, uid, input)
      setDocs((prev) => [created, ...prev])
    },
    [circleId, uid]
  )

  const update = useCallback(
    async (docId: string, fields: DocumentFields) => {
      if (!circleId) throw new Error('No circle')
      await documents.updateDocumentFields(circleId, docId, fields)
      setDocs((prev) => prev.map((d) => (d.id === docId ? { ...d, ...fields, title: fields.title.trim() } : d)))
    },
    [circleId]
  )

  const remove = useCallback(
    async (docId: string) => {
      if (!circleId) throw new Error('No circle')
      const target = docs.find((d) => d.id === docId)
      if (!target) return
      await documents.removeDocument(circleId, target)
      setDocs((prev) => prev.filter((d) => d.id !== docId))
    },
    [circleId, docs]
  )

  return { documents: sortDocuments(docs), loading, error, upload, update, remove }
}
