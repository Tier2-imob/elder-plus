/**
 * Exporta os Termos de Uso e a Política de Privacidade (fonte: src/legal) para Markdown em
 * docs/legal/, para revisão do jurídico. Uso: node scripts/export-legal.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs'

import { LEGAL_IS_DRAFT } from '../src/legal/company.ts'
import { PRIVACY_POLICY } from '../src/legal/privacy.ts'
import { TERMS_OF_USE } from '../src/legal/terms.ts'

const aviso = LEGAL_IS_DRAFT
  ? '> **RASCUNHO para revisão jurídica.** Campos "[a definir]" dependem da razão social/CNPJ do Elder+.\n\n'
  : ''

function toMarkdown(doc) {
  const out = [`# ${doc.title}\n`, aviso, `${doc.intro}\n`]
  for (const s of doc.sections) {
    out.push(`## ${s.title}\n`)
    for (const p of s.paragraphs ?? []) out.push(`${p}\n`)
    if (s.bullets) out.push(s.bullets.map((b) => `- ${b}`).join('\n') + '\n')
    for (const p of s.after ?? []) out.push(`${p}\n`)
  }
  return out.join('\n')
}

mkdirSync(new URL('../docs/legal/', import.meta.url), { recursive: true })
writeFileSync(new URL('../docs/legal/termos-de-uso.md', import.meta.url), toMarkdown(TERMS_OF_USE))
writeFileSync(new URL('../docs/legal/politica-de-privacidade.md', import.meta.url), toMarkdown(PRIVACY_POLICY))
console.log('Exportado em docs/legal/')
