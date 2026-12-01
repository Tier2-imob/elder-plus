import assert from 'node:assert/strict'
import { test } from 'node:test'

import { MAX_CUSTOM_CATEGORIES, sameName, validateCategoryName } from '../../src/services/task-categories.ts'

const builtin = ['Consulta', 'Medicação', 'Tarefa doméstica']
const mine = [{ id: 'a', label: 'Fisioterapia' }, { id: 'b', label: 'Banho' }]

test('sameName ignores case, accents and extra spaces', () => {
  assert.equal(sameName('  Medicação  '), sameName('medicacao'))
  assert.equal(sameName('Tarefa   doméstica'), sameName('tarefa domestica'))
})

test('a new, different name is accepted', () => {
  assert.equal(validateCategoryName('Hidratação', builtin, mine), undefined)
})

test('a name needs at least two letters', () => {
  assert.ok(validateCategoryName('a', builtin, mine))
  assert.ok(validateCategoryName('   ', builtin, mine))
})

test('a built-in name or another of mine is refused, however it is typed', () => {
  assert.ok(validateCategoryName('medicacao', builtin, mine))
  assert.ok(validateCategoryName('  fisioterapia ', builtin, mine))
})

test('editing a category does not collide with itself', () => {
  assert.equal(validateCategoryName('Fisioterapia', builtin, mine, 'a'), undefined)
  assert.ok(validateCategoryName('Banho', builtin, mine, 'a'))
})

test('there is a limit of categories per account', () => {
  const many = Array.from({ length: MAX_CUSTOM_CATEGORIES }, (_, i) => ({ id: String(i), label: `Cat ${i}` }))
  assert.ok(validateCategoryName('Nova', builtin, many))
  // Editing one of them is still fine at the limit.
  assert.equal(validateCategoryName('Cat 0 editada', builtin, many, '0'), undefined)
})
