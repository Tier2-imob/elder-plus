import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'

import { softEdge } from '@/components/care/TaskPickers'
import { useColors, useTheme } from '@/theme/theme-context'

// O visual padrão de cartões, linhas e pills do app: fundo navy suave (6%) e borda navy suave, igual às
// pills de categoria do modal de nova tarefa. Um só tamanho: cantos grandes e o mesmo respiro interno.
// Não monte cartões ou pills soltos com `bg-surface border-hairline` etc.: use as peças deste arquivo,
// para a aparência não divergir de tela em tela. (Ficam de fora, de propósito, os destaques em navy cheio,
// os avisos coloridos por situação e as janelas.)

/** Fundo e borda do cartão (para quem precisa do estilo num componente próprio). */
export function useCardStyle() {
  const colors = useColors()
  const { contrast } = useTheme()
  return { backgroundColor: colors.tint(0.06), borderWidth: 1.4, borderColor: softEdge(colors, contrast) } as const
}

/** Fundo e borda das peças pequenas dentro de um cartão (avatar, selo, botão neutro): destacam-se do fundo dele. */
export function useInnerStyle() {
  const colors = useColors()
  const { contrast } = useTheme()
  return { backgroundColor: colors.surface, borderWidth: 1.2, borderColor: softEdge(colors, contrast) } as const
}

/**
 * O cartão padrão. Com `onPress` vira um botão (linhas tocáveis). `className` serve só para o layout do
 * conteúdo (ex.: `flex-row items-center gap-4`), nunca para cor, borda, raio ou respiro. `flush` tira a
 * margem de baixo, para quando o espaçamento vem de fora.
 */
export function Card({
  children,
  onPress,
  className = '',
  flush = false,
  disabled,
  accessibilityRole = 'button',
  accessibilityState,
  accessibilityLabel,
  accessibilityHint,
}: {
  children: ReactNode
  onPress?: () => void
  className?: string
  flush?: boolean
  disabled?: boolean
  accessibilityRole?: 'button' | 'switch' | 'link'
  accessibilityState?: { checked?: boolean; selected?: boolean; disabled?: boolean }
  accessibilityLabel?: string
  accessibilityHint?: string
}) {
  const style = useCardStyle()
  const classes = `rounded-3xl p-5 ${flush ? '' : 'mb-4'} ${className}`
  if (onPress) {
    return (
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityState={accessibilityState}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        disabled={disabled}
        onPress={onPress}
        className={`${classes} active:opacity-70`}
        style={style}
      >
        {children}
      </Pressable>
    )
  }
  return (
    <View className={classes} style={style}>
      {children}
    </View>
  )
}

/** A pill de informação (não tocável): mesmo tamanho em todo o app. Dentro de um cartão, `inner` a destaca do fundo dele. */
export function Pill({ label, inner = false }: { label: string; inner?: boolean }) {
  const colors = useColors()
  const { contrast } = useTheme()
  const innerStyle = useInnerStyle()
  const style = inner
    ? innerStyle
    : { backgroundColor: colors.tint(0.06), borderWidth: 1.2, borderColor: softEdge(colors, contrast) }
  return (
    <View className="px-3 py-1.5 rounded-full" style={style}>
      <Text className="font-hanken-bold text-xs" style={{ color: colors.heading }}>
        {label}
      </Text>
    </View>
  )
}
