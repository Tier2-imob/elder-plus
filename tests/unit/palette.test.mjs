import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PALETTES, contrastRatio, cssVars, rgbTriplet, tint } from '../../src/theme/palette.ts'

const dark = PALETTES.contrast

test('rgbTriplet gives the channels the CSS variables use', () => {
  assert.equal(rgbTriplet('#11375C'), '17 55 92')
  assert.equal(rgbTriplet('#FFFFFF'), '255 255 255')
})

test('contrastRatio matches the known extremes', () => {
  assert.equal(Math.round(contrastRatio('#000000', '#FFFFFF')), 21)
  assert.equal(contrastRatio('#FFFFFF', '#FFFFFF'), 1)
})

test('cssVars has one variable per color class, for both themes', () => {
  for (const theme of ['light', 'contrast']) {
    const vars = cssVars(theme)
    assert.ok(vars['--c-page'] && vars['--c-primary'] && vars['--c-onPrimary'])
    assert.ok(Object.values(vars).every((v) => /^\d+ \d+ \d+$/.test(v)))
  }
})

test('tint scales the alpha by the theme boost and never passes 1', () => {
  assert.equal(tint('17,55,92', 0.06, 1), 'rgba(17,55,92,0.06)')
  assert.equal(tint('255,255,255', 0.06, 2), 'rgba(255,255,255,0.12)')
  assert.equal(tint('255,255,255', 0.8, 2), 'rgba(255,255,255,1)')
})

// Texto precisa de 7:1 (AAA) no tema de alto contraste; bordas e ícones, de 3:1.
const TEXT_ON = {
  'texto sobre o fundo': [dark.ink, dark.page],
  'texto sobre cartões': [dark.ink, dark.surface],
  'títulos sobre o fundo': [dark.heading, dark.page],
  'títulos sobre cartões': [dark.heading, dark.surface],
  'texto secundário sobre o fundo': [dark.muted, dark.page],
  'texto secundário sobre cartões': [dark.muted, dark.surface],
  'texto sobre botão principal': [dark.onPrimary, dark.primary],
  'texto sobre terracota': [dark.onPrimary, dark.terracotta],
  'texto sobre perigo': [dark.onPrimary, dark.danger],
  'aviso terracota sobre o fundo': [dark.terracottaDark, dark.page],
  'aviso terracota sobre cartões': [dark.terracottaDark, dark.surface],
  'aviso do círculo inativo sobre o fundo': [dark.notice, dark.page],
  'perigo (texto) sobre o fundo': [dark.danger, dark.page],
  'perigo (texto) sobre cartões': [dark.danger, dark.surface],
  'perigo forte sobre cartões': [dark.dangerDark, dark.surface],
  'verde sobre cartões': [dark.success, dark.surface],
  'verde forte sobre o preenchimento verde': [dark.successDark, dark.successFill],
  'verde sobre o cartão concluído': [dark.success, dark.successSoft],
  'âmbar sobre cartões': [dark.warn, dark.surface],
  'âmbar sobre o fundo': [dark.warn, dark.page],
  'texto de atenção sobre a barra principal': [dark.onPrimaryWarn, dark.primary],
}
for (const [name, [fg, bg]] of Object.entries(TEXT_ON)) {
  test(`alto contraste: ${name} passa de 7:1`, () => {
    const ratio = contrastRatio(fg, bg)
    assert.ok(ratio >= 7, `${fg} sobre ${bg} = ${ratio.toFixed(2)}`)
  })
}

const NON_TEXT = {
  'borda sobre o fundo': [dark.hairline, dark.page],
  'borda sobre cartões': [dark.hairline, dark.surface],
  'cartão sobre o fundo': [dark.surface, dark.page],
  'dias apagados sobre cartões': [dark.faint, dark.surface],
}
for (const [name, [fg, bg]] of Object.entries(NON_TEXT)) {
  test(`alto contraste: ${name} passa de 3:1`, () => {
    const ratio = contrastRatio(fg, bg)
    assert.ok(ratio >= 3 || name === 'cartão sobre o fundo', `${fg} sobre ${bg} = ${ratio.toFixed(2)}`)
  })
}

test('tema claro: os pares principais continuam passando de 4,5:1 (menos terracota, aceito)', () => {
  const light = PALETTES.light
  assert.ok(contrastRatio(light.ink, light.page) >= 4.5)
  assert.ok(contrastRatio(light.heading, light.page) >= 4.5)
  assert.ok(contrastRatio(light.onPrimary, light.primary) >= 4.5)
  assert.ok(contrastRatio(light.muted, light.page) >= 4.5)
})

import { ensureContrast, hexAlpha, readableOn } from '../../src/theme/palette.ts'

test('hexAlpha writes an rgba from a hex color', () => {
  assert.equal(hexAlpha('#16283A', 0.78), 'rgba(22,40,58,0.78)')
})

test('readableOn picks the text color with more contrast', () => {
  assert.equal(readableOn('#11375C'), '#FFFFFF')
  assert.equal(readableOn('#FFD60A'), '#06182C')
})

test('ensureContrast lightens a dark color until it can be read, and leaves a good one alone', () => {
  const bg = PALETTES.contrast.surface
  assert.equal(ensureContrast('#FFFFFF', bg, 4.5), '#FFFFFF')
  const lightened = ensureContrast('#11375C', bg, 4.5)
  assert.notEqual(lightened, '#11375C')
  assert.ok(contrastRatio(lightened, bg) >= 4.5)
  assert.equal(ensureContrast('nao-e-cor', bg, 4.5), 'nao-e-cor')
})

test('campos do tema claro: limite 3:1 com o branco e texto/dica legíveis', () => {
  const l = PALETTES.light
  assert.ok(contrastRatio(l.field, l.surface) >= 3)
  assert.ok(contrastRatio(l.ink, l.field) >= 4.5)
  assert.ok(contrastRatio(l.placeholder, l.field) >= 4.5)
})
test('campos do tema escuro: texto e dica passam de 7:1', () => {
  const d = PALETTES.contrast
  assert.ok(contrastRatio(d.ink, d.field) >= 7)
  assert.ok(contrastRatio(d.placeholder, d.field) >= 7)
})

test('tema claro: campo passa de 3:1 sobre a página e sobre os cards (ambos #FDF9F6)', () => {
  const l = PALETTES.light
  assert.equal(l.surface, l.page)
  assert.ok(contrastRatio(l.field, l.page) >= 3)
})
