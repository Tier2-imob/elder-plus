import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'

import { makeInviteCode, normalizeInviteCode } from '../../src/services/invite-code.ts'

const crypto = (n) => new Uint8Array(randomBytes(n))
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

test('código novo: ELDER-XXXXX-XXXXX com o alfabeto sem 0/O/1/I/L', () => {
  for (let i = 0; i < 200; i++) {
    const code = makeInviteCode(crypto)
    assert.match(code, /^ELDER-[A-Z0-9]{5}-[A-Z0-9]{5}$/)
    assert.ok([...code.replace(/ELDER-|-/g, '')].every((c) => ALPHABET.includes(c)))
  }
})

test('descarta bytes que enviesariam o sorteio (>= 248)', () => {
  // Bytes 248..255 seriam descartados; só os válidos (0..30) entram: 0 = A, 30 = 9.
  const feed = [255, 250, 248, 0, 30, 31, 62, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]
  let i = 0
  const code = makeInviteCode((n) => new Uint8Array(Array.from({ length: n }, () => feed[i++ % feed.length])))
  assert.match(code, /^ELDER-[A-Z0-9]{5}-[A-Z0-9]{5}$/)
  assert.equal(code.replace(/ELDER-|-/g, '').slice(0, 2), 'A9')
})

test('os sorteios não se repetem', () => {
  const seen = new Set(Array.from({ length: 500 }, () => makeInviteCode(crypto)))
  assert.equal(seen.size, 500)
})

test('normaliza o que a pessoa digita (novo e antigo)', () => {
  assert.equal(normalizeInviteCode('elder k7qm3 wzp9x'), 'ELDER-K7QM3-WZP9X')
  assert.equal(normalizeInviteCode('K7QM3WZP9X'), 'ELDER-K7QM3-WZP9X')
  assert.equal(normalizeInviteCode('ELDER-K7QM-3WZP'), 'ELDER-K7QM-3WZP')
  assert.equal(normalizeInviteCode('K7QM3WZP'), 'ELDER-K7QM-3WZP')
  assert.equal(normalizeInviteCode('K7QM3W'), null)
  assert.equal(normalizeInviteCode('K7QM3WZP9XX'), null)
  assert.equal(normalizeInviteCode('K7QM0WZP'), null)
})
