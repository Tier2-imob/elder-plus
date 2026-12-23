import assert from 'node:assert/strict'
import test from 'node:test'

import {
  DEFAULT_PREFS,
  NOTIFICATION_CATEGORIES,
  CATEGORY_INFO,
  isQuietHour,
  normalizePrefs,
  shouldDeliver,
} from '../../src/services/notifications/categories.ts'

test('todas as categorias têm texto e canal próprio', () => {
  const channels = new Set()
  for (const key of NOTIFICATION_CATEGORIES) {
    const info = CATEGORY_INFO[key]
    assert.ok(info.label && info.description)
    assert.ok(!channels.has(info.channelId), `canal repetido: ${info.channelId}`)
    channels.add(info.channelId)
  }
})

test('preferências: sem documento, tudo ligado, silêncio da noite ligado e texto neutro', () => {
  const prefs = normalizePrefs(undefined)
  assert.deepEqual(prefs, DEFAULT_PREFS)
  assert.equal(prefs.showDetails, false)
  assert.equal(prefs.quietHours, true)
  assert.ok(Object.values(prefs.categories).every(Boolean))
})

test('preferências: lê o que foi salvo e ignora lixo', () => {
  const prefs = normalizePrefs({ categories: { mural: false, tarefas: 'x', inventada: false }, quietHours: false, showDetails: true })
  assert.equal(prefs.categories.mural, false)
  assert.equal(prefs.categories.tarefas, true)
  assert.equal(prefs.quietHours, false)
  assert.equal(prefs.showDetails, true)
  assert.equal(Object.keys(prefs.categories).length, NOTIFICATION_CATEGORIES.length)
})

test('silêncio da noite: das 22h às 7h', () => {
  assert.equal(isQuietHour(22), true)
  assert.equal(isQuietHour(23), true)
  assert.equal(isQuietHour(0), true)
  assert.equal(isQuietHour(6), true)
  assert.equal(isQuietHour(7), false)
  assert.equal(isQuietHour(12), false)
  assert.equal(isQuietHour(21), false)
})

test('entrega: categoria desligada nunca passa; à noite só o urgente', () => {
  const prefs = normalizePrefs({ categories: { mural: false } })
  assert.equal(shouldDeliver(prefs, 'mural', false, 12), false)
  assert.equal(shouldDeliver(prefs, 'mural', true, 12), false)
  assert.equal(shouldDeliver(prefs, 'tarefas', false, 12), true)
  assert.equal(shouldDeliver(prefs, 'tarefas', false, 23), false)
  assert.equal(shouldDeliver(prefs, 'medicamentos', true, 23), true)
  const noQuiet = normalizePrefs({ quietHours: false })
  assert.equal(shouldDeliver(noQuiet, 'tarefas', false, 23), true)
})
