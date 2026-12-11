import AsyncStorage from '@react-native-async-storage/async-storage'
import { vars } from 'nativewind'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Modal as RNModal, View, type ModalProps } from 'react-native'

import { PALETTES, cssVars, tint, type Palette, type ThemeName } from './palette'

const STORAGE_KEY = 'elder.theme'

/** As cores do tema atual, mais os tons translúcidos já na cor certa do tema. */
export type Colors = Palette & {
  /** `primary` translúcido (no escuro, branco): fundos suaves de chips e botões. */
  tint: (alpha: number) => string
  dangerTint: (alpha: number) => string
  successTint: (alpha: number) => string
  warnTint: (alpha: number) => string
  mutedTint: (alpha: number) => string
}

type ThemeValue = {
  theme: ThemeName
  /** O tema escuro de alto contraste está ligado. */
  contrast: boolean
  setContrast: (on: boolean) => void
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
  }
}

/**
 * O tema do aplicativo (claro ou escuro de alto contraste), lembrado no aparelho. Envolve a árvore
 * com as variáveis CSS do tema, que é o que muda as cores das classes (`bg-surface`, `text-heading`...);
 * as cores usadas em estilos (`style`, ícones) vêm de `useColors()`.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>('light')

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

  const setContrast = useCallback((on: boolean) => {
    const next: ThemeName = on ? 'contrast' : 'light'
    setTheme(next)
    AsyncStorage.setItem(STORAGE_KEY, next).catch((e) => console.warn('theme save failed', e))
  }, [])

  const value = useMemo<ThemeValue>(
    () => ({ theme, contrast: theme === 'contrast', setContrast, colors: buildColors(theme), cssVars: vars(cssVars(theme)) }),
    [theme, setContrast]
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
  return (
    <RNModal {...props}>
      <View style={[{ flex: 1 }, themeVars]}>{children}</View>
    </RNModal>
  )
}
