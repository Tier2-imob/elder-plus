import { Directory, File, Paths } from 'expo-file-system'

import { safeFileName } from '@/services/documents'

// Cópias temporárias dos documentos baixados (para mostrar ou abrir). Ficam no cache privado do app e
// são apagadas ao abrir outro documento, ao sair da tela e ao iniciar o app: o prontuário não deve
// ficar espalhado pelo aparelho.
const folder = () => new Directory(Paths.cache, 'prontuario')

/** Apaga todas as cópias temporárias de documentos. */
export function clearDocumentCache(): void {
  try {
    const dir = folder()
    if (dir.exists) dir.delete()
  } catch (e) {
    console.warn('clearDocumentCache failed', e)
  }
}

/** Grava o arquivo baixado no cache (apagando as cópias anteriores) e devolve seu endereço local. */
export function saveToCache(bytes: Uint8Array, fileName: string): string {
  clearDocumentCache()
  const dir = folder()
  dir.create({ intermediates: true, idempotent: true })
  const file = new File(dir, safeFileName(fileName))
  file.create({ overwrite: true })
  file.write(bytes)
  return file.uri
}
