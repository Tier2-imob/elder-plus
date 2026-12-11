import { Image, ImageProps } from 'react-native'

import { useColors, useTheme } from '@/theme/theme-context'

type LogoProps = Omit<ImageProps, 'source' | 'resizeMode'> & { size?: 'sm' | 'md' | 'lg' }

const SIZES = {
  sm: { width: 80, height: 24 },
  md: { width: 112, height: 32 },
  lg: { width: 144, height: 40 },
}

export function Logo({ size = 'md', style, ...props }: LogoProps) {
  const { contrast } = useTheme()
  const colors = useColors()
  return (
    <Image
      source={require('@/assets/images/brand/Logo Horizontal - azul.png')}
      resizeMode="contain"
      // No alto contraste o azul some no fundo escuro: a marca vira uma cor só, em laranja (terracota claro).
      style={[SIZES[size], contrast ? { tintColor: colors.terracotta } : null, style]}
      {...props}
    />
  )
}