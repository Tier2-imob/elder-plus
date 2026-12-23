// Limites de uso de UM círculo. O projeto (Firestore e Storage) é compartilhado por todos os círculos e
// cobrado pelo uso, então nenhum círculo pode consumir sem teto. Valem para o círculo inteiro, somando o
// que todos os membros criam.
//
// Duas camadas usam estes mesmos números:
//   - o app confere ANTES de criar/enviar e mostra uma mensagem clara (services/firebase/usage.ts);
//   - as Cloud Functions conferem DEPOIS de criado e removem o que passar do teto (functions/src/index.ts),
//     o que cobre uma corrida entre dois aparelhos ou um app adulterado.
// Módulo puro (sem rede): é compartilhado com as funções e coberto por testes.

/** Itens contados por coleção do círculo. */
export type CountKind = 'tasks' | 'medications' | 'documents'

export const USAGE_LIMITS = {
  tasks: 2000,
  medications: 200,
  documents: 500,
  /** Arquivos do círculo somados: documentos do prontuário + comprovantes de tarefas. */
  storageBytes: 200 * 1024 * 1024,
} as const

/** Código do erro, que a tela traduz com `limitMessage`. */
export type LimitCode = 'limit/tasks' | 'limit/medications' | 'limit/documents' | 'limit/storage'

const COUNT_CODE: Record<CountKind, LimitCode> = {
  tasks: 'limit/tasks',
  medications: 'limit/medications',
  documents: 'limit/documents',
}

const fmt = (n: number) => n.toLocaleString('pt-BR')

const MESSAGES: Record<LimitCode, string> = {
  'limit/tasks': `Este círculo chegou ao limite de ${fmt(USAGE_LIMITS.tasks)} tarefas. Exclua tarefas antigas para criar novas.`,
  'limit/medications': `Este círculo chegou ao limite de ${fmt(USAGE_LIMITS.medications)} medicamentos. Exclua medicamentos que não usa mais para adicionar novos.`,
  'limit/documents': `Este círculo chegou ao limite de ${fmt(USAGE_LIMITS.documents)} documentos no prontuário. Exclua documentos antigos para enviar novos.`,
  'limit/storage': `Os arquivos deste círculo chegaram ao limite de ${USAGE_LIMITS.storageBytes / (1024 * 1024)} MB. Exclua documentos ou comprovantes antigos para enviar novos.`,
}

/** Passaria do limite se `adding` itens fossem somados aos `current` que já existem? */
export function exceedsCount(kind: CountKind, current: number, adding = 1): boolean {
  return current + adding > USAGE_LIMITS[kind]
}

/** Passaria do limite de armazenamento se `adding` bytes fossem somados aos `used` que já existem? */
export function exceedsStorage(usedBytes: number, adding = 0): boolean {
  return usedBytes + adding > USAGE_LIMITS.storageBytes
}

export function limitCodeFor(kind: CountKind | 'storage'): LimitCode {
  return kind === 'storage' ? 'limit/storage' : COUNT_CODE[kind]
}

export function limitMessage(code: LimitCode): string {
  return MESSAGES[code]
}

export type LimitError = Error & { code: LimitCode }

export function limitError(kind: CountKind | 'storage'): LimitError {
  const code = limitCodeFor(kind)
  const error = new Error(code) as LimitError
  error.code = code
  return error
}

/** A mensagem para mostrar quando `e` é um erro de limite; `undefined` para qualquer outro erro. */
export function limitMessageOf(e: unknown): string | undefined {
  const code = (e as { code?: unknown } | null)?.code
  return typeof code === 'string' && code in MESSAGES ? MESSAGES[code as LimitCode] : undefined
}
