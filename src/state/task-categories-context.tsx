import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import * as categories from '@/services/firebase/task-categories'
import type { TaskCategoryDoc, TaskCategoryFields } from '@/services/firebase/task-categories'
import { useAccount } from '@/state/account-context'

type TaskCategoriesValue = {
  /** The signed-in user's own categories, oldest first. */
  categories: TaskCategoryDoc[]
  loading: boolean
  /** Create/update/remove reject on failure so the form can show the error. */
  create: (fields: TaskCategoryFields) => Promise<TaskCategoryDoc>
  update: (id: string, fields: TaskCategoryFields) => Promise<void>
  remove: (id: string) => Promise<void>
}

const TaskCategoriesContext = createContext<TaskCategoriesValue | undefined>(undefined)

/**
 * The user's task categories, loaded once after sign-in and shared by the new-task form and the
 * account screen, so a change in one shows in the other. A category is a preset: a task keeps its own
 * copy of the name and color, so editing or deleting a category never touches tasks already made.
 */
export function TaskCategoriesProvider({ children }: { children: ReactNode }) {
  const { account } = useAccount()
  const uid = account?.uid
  const [list, setList] = useState<TaskCategoryDoc[]>([])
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
    categories
      .listTaskCategories(uid)
      .then((loaded) => {
        if (active) setList(loaded)
      })
      .catch((e) => console.warn('listTaskCategories failed', e))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [uid])

  const create = useCallback(
    async (fields: TaskCategoryFields) => {
      if (!uid) throw new Error('No signed-in user')
      const created = await categories.createTaskCategory(uid, fields)
      setList((prev) => [...prev, created])
      return created
    },
    [uid]
  )

  const update = useCallback(
    async (id: string, fields: TaskCategoryFields) => {
      if (!uid) throw new Error('No signed-in user')
      await categories.updateTaskCategory(uid, id, fields)
      setList((prev) => prev.map((c) => (c.id === id ? { ...c, ...fields, label: fields.label.trim().replace(/\s+/g, ' ') } : c)))
    },
    [uid]
  )

  const remove = useCallback(
    async (id: string) => {
      if (!uid) throw new Error('No signed-in user')
      await categories.deleteTaskCategory(uid, id)
      setList((prev) => prev.filter((c) => c.id !== id))
    },
    [uid]
  )

  const value = useMemo(() => ({ categories: list, loading, create, update, remove }), [list, loading, create, update, remove])

  return <TaskCategoriesContext.Provider value={value}>{children}</TaskCategoriesContext.Provider>
}

export function useTaskCategories(): TaskCategoriesValue {
  const context = useContext(TaskCategoriesContext)
  if (!context) throw new Error('useTaskCategories precisa ser usado dentro de um TaskCategoriesProvider')
  return context
}
