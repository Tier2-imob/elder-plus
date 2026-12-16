// Regras puras do prontuário (documentos do círculo): categorias, validação e formatação.
// O arquivo em si vai para o Firebase Storage; aqui só o que não depende de rede.

/** Categorias do prontuário (as mesmas que firestore.rules aceita). */
export const DOCUMENT_CATEGORIES = ['exame', 'receita', 'laudo', 'vacina', 'outro'] as const
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number]

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  exame: 'Exame',
  receita: 'Receita',
  laudo: 'Laudo',
  vacina: 'Vacina',
  outro: 'Outro',
}

/** Tipos aceitos (também conferidos em firestore.rules e storage.rules). */
export const DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const
export type DocumentType = (typeof DOCUMENT_TYPES)[number]

/** Tamanho máximo de um arquivo: 10 MB. */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024

export type DocumentFields = {
  title: string
  category: DocumentCategory
  /** "AAAA-MM-DD", quando informada. */
  docDate: string | null
}

export type DocumentFileInfo = { fileName: string; contentType: string; size: number }

export type DocumentErrors = { title?: string; file?: string }

export function isDocumentType(value: string): value is DocumentType {
  return (DOCUMENT_TYPES as readonly string[]).includes(value)
}

/**
 * O tipo do arquivo: usa o que o aparelho informou e, na falta dele, a extensão do nome.
 * `null` quando não é PDF, JPG ou PNG.
 */
export function detectDocumentType(fileName: string, mimeType?: string | null): DocumentType | null {
  const mime = (mimeType ?? '').toLowerCase()
  if (mime === 'image/jpg') return 'image/jpeg'
  if (isDocumentType(mime)) return mime
  const extension = fileName.toLowerCase().split('.').pop() ?? ''
  if (extension === 'pdf') return 'application/pdf'
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg'
  if (extension === 'png') return 'image/png'
  return null
}

/** Nome seguro para o caminho no Storage: sem barras, acentos ou símbolos, no máximo 80 caracteres. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^[._]+/, '')
  const dot = cleaned.lastIndexOf('.')
  const extension = dot > 0 ? cleaned.slice(dot).slice(0, 8) : ''
  const base = (dot > 0 ? cleaned.slice(0, dot) : cleaned).slice(0, 80 - extension.length)
  return `${base || 'documento'}${extension}`
}

/** Valida o título e o arquivo escolhido antes de enviar. */
export function validateDocument(
  fields: Pick<DocumentFields, 'title'>,
  file: { size: number; contentType: string | null } | null
): DocumentErrors {
  const errors: DocumentErrors = {}
  const title = fields.title.trim()
  if (title.length < 2) errors.title = 'Informe um título para o documento.'
  else if (title.length > 100) errors.title = 'O título pode ter no máximo 100 caracteres.'

  if (!file) errors.file = 'Escolha o arquivo do documento.'
  else if (!file.contentType) errors.file = 'Formato não aceito. Use PDF, JPG ou PNG.'
  else if (file.size <= 0) errors.file = 'O arquivo está vazio.'
  else if (file.size > MAX_DOCUMENT_BYTES) errors.file = 'O arquivo é maior que 10 MB. Reduza o tamanho e tente de novo.'
  return errors
}

export const hasDocumentErrors = (errors: DocumentErrors) => Object.keys(errors).length > 0

/** "2,3 MB", "480 KB". */
export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export type DocDateResult = { value: string | null; error?: undefined } | { value?: undefined; error: string }

/**
 * Data do documento digitada ("15/03/2026") → "AAAA-MM-DD". Vazia é aceita (`null`); senão tem de
 * ser uma data real, que não esteja no futuro e de 1950 em diante.
 */
export function parseDocDate(input: string, today: Date = new Date()): DocDateResult {
  const text = input.trim()
  if (!text) return { value: null }
  const invalid = { error: 'Data inválida. Use dia/mês/ano, por exemplo 15/03/2026.' }
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text)
  if (!match) return invalid
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return invalid
  if (year < 1950) return { error: 'Confira o ano do documento.' }
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  if (date.getTime() > todayUtc) return { error: 'A data do documento não pode ser no futuro.' }
  const pad = (n: number) => String(n).padStart(2, '0')
  return { value: `${year}-${pad(month)}-${pad(day)}` }
}

/** Mais recentes primeiro: pela data do documento e, na falta dela, pelo envio. */
export function sortDocuments<T extends { docDate: string | null; createdAtMs: number }>(docs: T[]): T[] {
  const key = (d: T) => d.docDate ?? new Date(d.createdAtMs).toISOString().slice(0, 10)
  return [...docs].sort((a, b) => (key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : b.createdAtMs - a.createdAtMs))
}
