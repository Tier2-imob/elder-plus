/**
 * Estrutura dos textos legais (Termos de Uso e Política de Privacidade).
 * Sem imports de React nem de Firebase: o mesmo conteúdo é exibido no app e exportado para
 * Markdown (scripts/export-legal.mjs), para revisão do jurídico.
 */

export type LegalSection = {
  title: string
  paragraphs?: string[]
  bullets?: string[]
  /** Parágrafos depois da lista (por exemplo, uma ressalva). */
  after?: string[]
}

export type LegalDoc = {
  title: string
  /** Resumo curto, mostrado antes das seções. */
  intro: string
  sections: LegalSection[]
}
