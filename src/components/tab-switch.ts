import { useMemo } from 'react'
import { Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'

/** Deslize das telas das abas (o mesmo das telas empilhadas, como Minha conta). */
export const TAB_SLIDE_MS = 190
/** Deslize do destaque da barra flutuante. */
export const NAV_SLIDE_MS = 280

const EASE = Easing.out(Easing.cubic)

/**
 * Estado da troca de aba guardado na thread de interface (Reanimated). Quem toca na barra ou arrasta a tela
 * muda estes valores direto ali, então a tela e o destaque respondem na hora mesmo que o JavaScript esteja
 * ocupado (por exemplo, ao voltar para o app, quando os dados do círculo chegam todos de uma vez). O React e a
 * URL só acompanham depois.
 */
export type TabSwitch = {
  /** Aba que está saindo (índice). */
  from: SharedValue<number>
  /** Aba escolhida (índice): é a "verdade" do que aparece na tela. */
  to: SharedValue<number>
  /** Lado de onde a aba nova entra: 1 = da direita, -1 = da esquerda. */
  dir: SharedValue<number>
  /** 0 → 1: deslize das telas. */
  progress: SharedValue<number>
  /** 0 → 1: deslize do destaque da barra. */
  nav: SharedValue<number>
}

export function useTabSwitch(initial: number): TabSwitch {
  const from = useSharedValue(initial)
  const to = useSharedValue(initial)
  const dir = useSharedValue(1)
  const progress = useSharedValue(1)
  const nav = useSharedValue(1)
  // O mesmo objeto a cada desenho: gestos e efeitos que dependem dele não são refeitos à toa.
  return useMemo(() => ({ from, to, dir, progress, nav }), [from, to, dir, progress, nav])
}

/** Começa a troca para `target`. Roda na thread de interface (ou no JS). Devolve false se já estava lá. */
export function startTabSwitch(s: TabSwitch, target: number, dir: number, animate: boolean): boolean {
  'worklet'
  if (target === s.to.value) return false
  s.from.value = s.to.value
  s.to.value = target
  s.dir.value = dir
  if (animate) {
    s.progress.value = 0
    s.progress.value = withTiming(1, { duration: TAB_SLIDE_MS, easing: EASE })
    s.nav.value = 0
    s.nav.value = withTiming(1, { duration: NAV_SLIDE_MS, easing: EASE })
  } else {
    s.progress.value = 1
    s.nav.value = 1
  }
  return true
}
