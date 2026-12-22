import assert from 'node:assert/strict'
import test from 'node:test'

import { COMPANY, LEGAL_IS_DRAFT, companyField } from '../../src/legal/company.ts'
import { PRIVACY_POLICY } from '../../src/legal/privacy.ts'
import { TERMS_OF_USE } from '../../src/legal/terms.ts'

for (const doc of [TERMS_OF_USE, PRIVACY_POLICY]) {
  test(`${doc.title}: seções completas e sem texto vazio`, () => {
    assert.ok(doc.intro.trim())
    assert.ok(doc.sections.length >= 8)
    const titles = new Set()
    for (const s of doc.sections) {
      assert.ok(s.title.trim())
      assert.ok(!titles.has(s.title), `título repetido: ${s.title}`)
      titles.add(s.title)
      const texts = [...(s.paragraphs ?? []), ...(s.bullets ?? []), ...(s.after ?? [])]
      assert.ok(texts.length > 0, `seção sem conteúdo: ${s.title}`)
      for (const t of texts) assert.ok(t.trim(), `texto vazio em: ${s.title}`)
    }
  })
}

test('empresa pendente: mostra "[a definir]" e marca como versão de testes', () => {
  assert.equal(companyField(null), '[a definir]')
  assert.equal(companyField('Elder Ltda'), 'Elder Ltda')
  assert.equal(LEGAL_IS_DRAFT, COMPANY.name === null || COMPANY.cnpj === null || COMPANY.contactEmail === null)
})

test('política de privacidade descreve a exclusão de conta e os direitos da LGPD', () => {
  const text = JSON.stringify(PRIVACY_POLICY)
  assert.match(text, /Excluir minha conta/)
  assert.match(text, /art\. 18/)
  assert.match(text, /sensíveis/)
})
