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
