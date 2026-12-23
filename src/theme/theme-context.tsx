import AsyncStorage from '@react-native-async-storage/async-storage'
import { vars } from 'nativewind'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Modal as RNModal, View, type ModalProps } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

import { PALETTES, cssVars, ensureContrast, hexAlpha, tint, type Palette, type ThemeName } from './palette'

const STORAGE_KEY = 'elder.theme'
const ANIMATIONS_KEY = 'elder.animations'

/** As cores do tema atual, mais os tons translúcidos já na cor certa do tema. */
export type Colors = Palette & {
  /** `primary` translúcido (no escuro, branco): fundos suaves de chips e botões. */
  tint: (alpha: number) => string
  dangerTint: (alpha: number) => string
  successTint: (alpha: number) => string
  warnTint: (alpha: number) => string
  mutedTint: (alpha: number) => string
  /** Uma cor qualquer com opacidade: `alpha('#16283A', 0.78)`. */
  alpha: (hex: string, alpha: number) => string
  /**
   * Uma cor que vem dos dados (categorias) pronta para ser lida sobre os cartões do tema: igual no claro;
   * no escuro de alto contraste, clareada até ter contraste.
   */
  legible: (hex: string) => string
}

/** Os tons de status (verde, vermelho, âmbar, cinza): cor do texto e fundo translúcido. */
export type Tone = 'success' | 'successStrong' | 'danger' | 'warn' | 'muted'

export function toneStyle(c: Colors, tone: Tone): { color: string; bg: string } {
  switch (tone) {
    case 'success': return { color: c.success, bg: c.successTint(0.12) }
    case 'successStrong': return { color: c.successDark, bg: c.successTint(0.16) }
    case 'danger': return { color: c.danger, bg: c.dangerTint(0.12) }
    case 'warn': return { color: c.warn, bg: c.warnTint(0.12) }
    case 'muted': return { color: c.muted, bg: c.mutedTint(0.14) }
  }
}

type ThemeValue = {
  theme: ThemeName
  /** O tema escuro de alto contraste está ligado. */
  contrast: boolean
  setContrast: (on: boolean) => void
  /** As animações do aplicativo estão ligadas (escolha da pessoa em Minha conta; padrão: ligadas). */
  animations: boolean
  setAnimations: (on: boolean) => void
  colors: Colors
  /** As variáveis CSS do tema, para quem renderiza fora da árvore principal (ex.: janelas). */
  cssVars: ReturnType<typeof vars>
}

const ThemeContext = createContext<ThemeValue | null>(null)

function buildColors(theme: ThemeName): Colors {
  const p = PALETTES[theme]
  return {
    ...p,
    tint: (a) => tint(p.tintBase, a, p.tintBoost),
    dangerTint: (a) => tint(theme === 'light' ? '192,57,43' : '255,168,158', a, p.tintBoost),
    successTint: (a) => tint(theme === 'light' ? '56,142,60' : '143,227,160', a, p.tintBoost),
    warnTint: (a) => tint(theme === 'light' ? '176,120,42' : '255,210,122', a, p.tintBoost),
    mutedTint: (a) => tint(theme === 'light' ? '96,110,120' : '201,213,224', a, p.tintBoost),
    alpha: hexAlpha,
    legible: (hex) => (theme === 'light' ? hex : ensureContrast(hex, p.surface, 4.5)),
  }
}

/**
 * O tema do aplicativo (claro ou escuro de alto contraste), lembrado no aparelho. Envolve a árvore
 * com as variáveis CSS do tema, que é o que muda as cores das classes (`bg-surface`, `text-heading`...);
 * as cores usadas em estilos (`style`, ícones) vêm de `useColors()`.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>('light')
  const [animations, setAnimationsState] = useState(true)

  useEffect(() => {
    let active = true
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (active && saved === 'contrast') setTheme('contrast')
      })
      .catch((e) => console.warn('theme load failed', e))
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    AsyncStorage.getItem(ANIMATIONS_KEY)
      .then((saved) => {
        if (active && saved === 'off') setAnimationsState(false)
      })
      .catch((e) => console.warn('animations load failed', e))
    return () => {
      active = false
    }
  }, [])

  const setAnimations = useCallback((on: boolean) => {
    setAnimationsState(on)
    AsyncStorage.setItem(ANIMATIONS_KEY, on ? 'on' : 'off').catch((e) => console.warn('animations save failed', e))
  }, [])

  const setContrast = useCallback((on: boolean) => {
    const next: ThemeName = on ? 'contrast' : 'light'
    setTheme(next)
    AsyncStorage.setItem(STORAGE_KEY, next).catch((e) => console.warn('theme save failed', e))
  }, [])

  const value = useMemo<ThemeValue>(
    () => ({ theme, contrast: theme === 'contrast', setContrast, animations, setAnimations, colors: buildColors(theme), cssVars: vars(cssVars(theme)) }),
    [theme, setContrast, animations, setAnimations]
  )

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, value.cssVars]}>{children}</View>
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme deve ser usado dentro do ThemeProvider')
  return value
}

/**
 * Deve-se evitar movimento? Verdadeiro quando o Android pede "remover animações" OU a pessoa desligou as
 * animações em Minha conta. Todas as animações do app consultam este hook.
 */
export function useReduceMotion(): boolean {
  const system = useReducedMotion()
  const { animations } = useTheme()
  return system || !animations
}

/** As cores do tema atual, para estilos e ícones (`style={{ color: c.heading }}`). */
export function useColors(): Colors {
  return useTheme().colors
}

/**
 * O `Modal` do React Native, com as variáveis do tema aplicadas por dentro: o conteúdo de uma janela é
 * desenhado fora da árvore principal, então não dá para contar com que ele herde as variáveis.
 */
export function Modal({ children, ...props }: ModalProps) {
  const { cssVars: themeVars } = useTheme()
  const reduceMotion = useReduceMotion()
  return (
    // Com as animações desligadas, a janela aparece e some sem o fade.
    <RNModal {...props} animationType={reduceMotion ? 'none' : props.animationType}>
      <View style={[{ flex: 1 }, themeVars]}>{children}</View>
    </RNModal>
  )
}
