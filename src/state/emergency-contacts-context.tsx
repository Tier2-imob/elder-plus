import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import * as contacts from '@/services/firebase/emergency-contacts'
import type { EmergencyContactDoc, EmergencyContactFields } from '@/services/firebase/emergency-contacts'
import { useAccount } from '@/state/account-context'

type EmergencyContactsValue = {
  /** The signed-in user's emergency contacts, oldest first. */
  contacts: EmergencyContactDoc[]
  /** Still reading them: the "no contact yet" card must not flash before they arrive. */
  loading: boolean
  /** Create/update/remove reject on failure so the form can show the error. */
  create: (fields: EmergencyContactFields) => Promise<void>
  update: (id: string, fields: EmergencyContactFields) => Promise<void>
  remove: (id: string) => Promise<void>
}

const EmergencyContactsContext = createContext<EmergencyContactsValue | undefined>(undefined)

/**
 * The account's emergency contacts, loaded once after sign-in and shared by the home alert card and
 * "Minha conta", so a change in one shows in the other. Same shape as the task categories.
 */
export function EmergencyContactsProvider({ children }: { children: ReactNode }) {
  const { account } = useAccount()
  const uid = account?.uid
  const [list, setList] = useState<EmergencyContactDoc[]>([])
  const [loading, setLoading] = useState(uid !== undefined)

  // Reset during render when the account changes, so another user never sees the previous one's.
  const [loadedFor, setLoadedFor] = useState(uid)
  if (loadedFor !== uid) {
    setLoadedFor(uid)
    setList([])
    setLoading(uid !== undefined)
  }

  useEffect(() => {
    if (!uid) return
    let active = true
    contacts
      .listEmergencyContacts(uid)
      .then((loaded) => {
        if (active) setList(loaded)
      })
      .catch((e) => console.warn('listEmergencyContacts failed', e))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [uid])

  const create = useCallback(
    async (fields: EmergencyContactFields) => {
      if (!uid) throw new Error('No signed-in user')
      const created = await contacts.createEmergencyContact(uid, fields)
      setList((prev) => [...prev, created])
    },
    [uid]
  )

  const update = useCallback(
    async (id: string, fields: EmergencyContactFields) => {
      if (!uid) throw new Error('No signed-in user')
      await contacts.updateEmergencyContact(uid, id, fields)
      setList((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                name: fields.name.trim().replace(/\s+/g, ' '),
                phone: fields.phone,
                relation: fields.relation.trim().replace(/\s+/g, ' '),
              }
            : c
        )
      )
    },
    [uid]
  )

  const remove = useCallback(
    async (id: string) => {
      if (!uid) throw new Error('No signed-in user')
      await contacts.deleteEmergencyContact(uid, id)
      setList((prev) => prev.filter((c) => c.id !== id))
    },
    [uid]
  )

  const value = useMemo(() => ({ contacts: list, loading, create, update, remove }), [list, loading, create, update, remove])

  return <EmergencyContactsContext.Provider value={value}>{children}</EmergencyContactsContext.Provider>
}

export function useEmergencyContacts(): EmergencyContactsValue {
  const context = useContext(EmergencyContactsContext)
  if (!context) throw new Error('useEmergencyContacts precisa ser usado dentro de um EmergencyContactsProvider')
  return context
}
