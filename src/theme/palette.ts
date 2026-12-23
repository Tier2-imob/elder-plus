/**
 * As cores do aplicativo, em dois temas: o claro (o de sempre) e o escuro de alto contraste.
 * Puro (sem imports), testado em tests/unit/palette.test.mjs — inclusive a razão de contraste de cada
 * par de cores do tema de alto contraste.
 *
 * Cada cor tem um PAPEL, não uma aparência: `primary` é o preenchimento dos botões principais (navy no
 * claro, amarelo no escuro) e `onPrimary` é o texto sobre ele; `heading` é a cor dos títulos.
 */

export type ThemeName = 'light' | 'contrast'

export type Palette = {
  /** Fundo das telas. */
  page: string
  /** Cartões, campos e janelas. */
  surface: string
  /** Títulos e ícones sobre o fundo. */
  heading: string
  /** Preenchimento dos botões principais, abas e blocos em destaque. */
  primary: string
  /** Texto e ícones sobre `primary`, `terracotta`, `danger` (qualquer preenchimento forte). */
  onPrimary: string
  /** Texto comum. */
  ink: string
  /** Texto secundário. */
  muted: string
  /** Bordas e divisórias. */
  hairline: string
  /** Borda dos cartões (família, tarefas, Minha conta): azul acinzentado discreto no claro; no alto contraste, a mesma `hairline`. */
  cardEdge: string
  /** Fundo dos campos de texto e a cor do texto de dica (placeholder). */
  field: string
  placeholder: string
  /** Preenchimento terracota (botão cancelar, destaque da navegação). */
  terracotta: string
  /** Terracota para texto de aviso e erro sobre o fundo. */
  terracottaDark: string
  /** Vermelho de perigo: preenchimento e texto. */
  danger: string
  /** Vermelho de perigo mais forte (título do alerta, botão apertado). */
  dangerDark: string
  /** Verde de "feito / em estoque": texto e ícone. */
  success: string
  /** Verde mais forte (texto sobre `successFill`). */
  successDark: string
  /** Preenchimento verde claro de "feito". */
  successFill: string
  /** Fundo do cartão de tarefa concluída. */
  successSoft: string
  /** Âmbar de "atrasou / aguardando". */
  warn: string
  /** Marrom dos avisos de círculo inativo e de falta de conexão. */
  notice: string
  /** Cinza apagado: dias passados, ícones vazios. */
  faint: string
  /** Texto de aviso sobre uma barra `primary` quando algo exige atenção. */
  onPrimaryWarn: string
  /** Texto e ícones sobre `terracotta` (no claro, escuro; antes era o `ink`). */
  onTerracotta: string
  /** Cor base (R,G,B) dos tons translúcidos: `primary` no claro, branco no escuro. */
  tintBase: string
  /** Quanto os tons translúcidos ficam mais fortes (no escuro precisam de mais, para aparecer). */
  tintBoost: number
}

export const PALETTES: Record<ThemeName, Palette> = {
  light: {
    page: '#FDF9F6',
    surface: '#FDF9F6',
    heading: '#11375C',
    primary: '#11375C',
    onPrimary: '#FFFFFF',
    ink: '#16283A',
    muted: '#606E78',
    hairline: '#E4DCD3',
    cardEdge: '#B4C1CF',
    field: '#ECEBEB',
    placeholder: '#4F5D68',
    terracotta: '#DD7C54',
    terracottaDark: '#B14D23',
    danger: '#C0392B',
    dangerDark: '#A93226',
    success: '#307A34',
    successDark: '#1F6B2A',
    successFill: '#C8E6C9',
    successSoft: '#F5FBF5',
    warn: '#906222',
    notice: '#9F4E2E',
    faint: '#C5CED6',
    onPrimaryWarn: '#FFB59A',
    onTerracotta: '#16283A',
    tintBase: '17,55,92',
    tintBoost: 1,
  },
  contrast: {
    page: '#06182C',
    surface: '#0E2E50',
    heading: '#FFFFFF',
    primary: '#FFD60A',
    onPrimary: '#06182C',
    ink: '#FFFFFF',
    muted: '#C9D5E0',
    hairline: '#9DB4CB',
    cardEdge: '#9DB4CB',
    field: '#0E2E50',
    placeholder: '#C9D5E0',
    terracotta: '#FFA27F',
    terracottaDark: '#FFB59A',
    danger: '#FFA89E',
    dangerDark: '#FFB4AB',
    success: '#8FE3A0',
    successDark: '#D4F7DC',
    successFill: '#1F5A33',
    successSoft: '#10382A',
    warn: '#FFD27A',
    notice: '#FFB59A',
    faint: '#8BA0B5',
    onPrimaryWarn: '#5E1F06',
    onTerracotta: '#06182C',
    tintBase: '255,255,255',
    tintBoost: 2,
  },
}

/** "#RRGGBB" → "R G B" (o formato das variáveis CSS que o NativeWind usa: rgb(var(--x) / <alpha>)). */
export function rgbTriplet(hex: string): string {
  const n = hex.replace('#', '')
  return `${parseInt(n.slice(0, 2), 16)} ${parseInt(n.slice(2, 4), 16)} ${parseInt(n.slice(4, 6), 16)}`
}

const TOKEN_KEYS = [
  'page', 'surface', 'heading', 'primary', 'onPrimary', 'ink', 'muted', 'hairline', 'field', 'terracotta',
  'terracottaDark', 'danger', 'notice', 'faint',
] as const

/** As variáveis CSS do tema (só as cores usadas em classes do Tailwind). */
export function cssVars(theme: ThemeName): Record<string, string> {
  const palette = PALETTES[theme]
  const out: Record<string, string> = {}
  for (const key of TOKEN_KEYS) out[`--c-${key}`] = rgbTriplet(palette[key])
  return out
}

/** Um tom translúcido: `rgba(base, alpha * reforço)`, com o alpha limitado a 1. */
export function tint(base: string, alpha: number, boost: number): string {
  return `rgba(${base},${Math.min(1, +(alpha * boost).toFixed(3))})`
}

/** Razão de contraste WCAG entre duas cores "#RRGGBB" (de 1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const n = hex.replace('#', '')
    const [r, g, bl] = [0, 2, 4].map((i) => {
      const c = parseInt(n.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** "#RRGGBB" + opacidade → "rgba(r,g,b,a)". */
export function hexAlpha(hex: string, alpha: number): string {
  return `rgba(${rgbTriplet(hex).split(' ').join(',')},${alpha})`
}

/** De duas cores de texto, a que tem mais contraste sobre `bg` (para preenchimentos de cor qualquer). */
export function readableOn(bg: string, light = '#FFFFFF', dark = '#06182C'): string {
  return contrastRatio(light, bg) >= contrastRatio(dark, bg) ? light : dark
}

/**
 * `hex` clareada, misturada com branco, até ter pelo menos `min` de contraste sobre `bg`. Para cores que
 * vêm dos dados (categorias) e podem sumir sobre um fundo escuro. Se já passa, volta igual.
 */
export function ensureContrast(hex: string, bg: string, min: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex
  let out = hex
  for (let step = 1; step <= 20 && contrastRatio(out, bg) < min; step++) {
    const t = step / 20
    const [r, g, b] = rgbTriplet(hex).split(' ').map(Number)
    const mix = (c: number) => Math.round(c + (255 - c) * t)
    out = '#' + [mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()
  }
  return out
}
