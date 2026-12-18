import { useSyncExternalStore } from 'react'

import type { CareTarget } from '@/services/search'

// Pedido de "abra isto em Cuidados": a busca da tela Explorar manda a aba (e, se houver, o formulário
// a abrir) e a tela de Cuidados atende e limpa o pedido. Fica fora do React porque Cuidados pode
// ainda nem ter sido montada quando o pedido é feito (as abas carregam sob demanda).

export type CareRequest = CareTarget & { id: number }

let current: CareRequest | null = null
let counter = 0
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((l) => l())

/** Pede à tela de Cuidados que abra uma aba (e um formulário). */
export function requestCare(target: CareTarget): void {
  counter += 1
  current = { ...target, id: counter }
  emit()
}

/** Cuidados avisa que atendeu o pedido (só o pedido indicado: um mais novo é preservado). */
export function consumeCareRequest(id: number): void {
  if (current?.id !== id) return
  current = null
  emit()
}

export function useCareRequest(): CareRequest | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => null
  )
}
