import assert from 'node:assert/strict'
import test from 'node:test'

import {
  MAX_DOCUMENT_BYTES,
  detectDocumentType,
  formatSize,
  parseDocDate,
  safeFileName,
  sortDocuments,
  validateDocument,
} from '../../src/services/documents.ts'

test('detecta o tipo pelo mime e, sem ele, pela extensão', () => {
  assert.equal(detectDocumentType('a.pdf', 'application/pdf'), 'application/pdf')
  assert.equal(detectDocumentType('a.JPG', null), 'image/jpeg')
  assert.equal(detectDocumentType('a.png', 'application/octet-stream'), 'image/png')
  assert.equal(detectDocumentType('foto', 'image/jpg'), 'image/jpeg')
  assert.equal(detectDocumentType('a.zip', 'application/zip'), null)
  assert.equal(detectDocumentType('semextensao', undefined), null)
})

test('nome do arquivo seguro: sem barras, acentos ou símbolos', () => {
  assert.equal(safeFileName('Exame de Sangue (março).pdf'), 'Exame_de_Sangue_marco_.pdf')
  assert.equal(safeFileName('../../etc/passwd'), 'etc_passwd')
  assert.equal(safeFileName('///'), 'documento')
  assert.ok(safeFileName('a'.repeat(200) + '.pdf').length <= 80)
  assert.ok(safeFileName('a'.repeat(200) + '.pdf').endsWith('.pdf'))
})

test('valida título e arquivo', () => {
  const ok = { size: 1000, contentType: 'application/pdf' }
  assert.deepEqual(validateDocument({ title: 'Hemograma' }, ok), {})
  assert.ok(validateDocument({ title: ' a ' }, ok).title)
  assert.ok(validateDocument({ title: 'x'.repeat(101) }, ok).title)
  assert.ok(validateDocument({ title: 'Hemograma' }, null).file)
  assert.ok(validateDocument({ title: 'Hemograma' }, { size: 10, contentType: null }).file)
  assert.ok(validateDocument({ title: 'Hemograma' }, { size: 0, contentType: 'application/pdf' }).file)
  assert.ok(validateDocument({ title: 'Hemograma' }, { size: MAX_DOCUMENT_BYTES + 1, contentType: 'application/pdf' }).file)
  assert.deepEqual(validateDocument({ title: 'Hemograma' }, { size: MAX_DOCUMENT_BYTES, contentType: 'application/pdf' }), {})
})

test('formata o tamanho', () => {
  assert.equal(formatSize(500), '1 KB')
  assert.equal(formatSize(480 * 1024), '480 KB')
  assert.equal(formatSize(2.3 * 1024 * 1024), '2,3 MB')
})

test('data do documento: vazia, válida, futura, inexistente e antiga', () => {
  const today = new Date(2026, 5, 10)
  assert.deepEqual(parseDocDate('', today), { value: null })
  assert.deepEqual(parseDocDate('15/03/2026', today), { value: '2026-03-15' })
  assert.ok(parseDocDate('11/06/2026', today).error)
  assert.ok(parseDocDate('31/02/2026', today).error)
  assert.ok(parseDocDate('15/03/1900', today).error)
  assert.ok(parseDocDate('2026-03-15', today).error)
  assert.deepEqual(parseDocDate('10/06/2026', today), { value: '2026-06-10' })
})

test('ordena do mais recente ao mais antigo', () => {
  const docs = [
    { id: 'a', docDate: '2026-01-10', createdAtMs: 3 },
    { id: 'b', docDate: null, createdAtMs: Date.UTC(2026, 4, 1) },
    { id: 'c', docDate: '2026-03-01', createdAtMs: 1 },
  ]
  assert.deepEqual(sortDocuments(docs).map((d) => d.id), ['b', 'c', 'a'])
})
