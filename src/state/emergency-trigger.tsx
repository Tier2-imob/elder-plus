import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import type { EmergencyTrigger } from '@/services/emergency-chain'

const STORAGE_KEY = 'emergencyTrigger'

type Value = {
  trigger: EmergencyTrigger
  setTrigger: (trigger: EmergencyTrigger) => void
}

const EmergencyTriggerContext = createContext<Value | undefined>(undefined)

/**
 * Como o botão de emergência é acionado (segurar ou dois toques rápidos), lembrado neste aparelho
 * como o tema. O padrão é segurar, que evita ligações sem querer no bolso.
 */
export function EmergencyTriggerProvider({ children }: { children: ReactNode }) {
  const [trigger, setTriggerState] = useState<EmergencyTrigger>('hold')

  useEffect(() => {
    let active = true
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (active && saved === 'double') setTriggerState('double')
      })
      .catch((e) => console.warn('emergency trigger load failed', e))
    return () => {
      active = false
    }
  }, [])

  const setTrigger = useCallback((next: EmergencyTrigger) => {
    setTriggerState(next)
    AsyncStorage.setItem(STORAGE_KEY, next).catch((e) => console.warn('emergency trigger save failed', e))
  }, [])

  const value = useMemo(() => ({ trigger, setTrigger }), [trigger, setTrigger])
  return <EmergencyTriggerContext.Provider value={value}>{children}</EmergencyTriggerContext.Provider>
}

export function useEmergencyTrigger(): Value {
  const value = useContext(EmergencyTriggerContext)
  if (!value) throw new Error('useEmergencyTrigger deve ser usado dentro do EmergencyTriggerProvider')
  return value
}
