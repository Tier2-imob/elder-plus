import { Timestamp } from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  TASK_CATEGORIES,
  type NewTaskInput,
  type Task,
  type TaskCategory,
} from '@/components/care/types';
import { hasPermission } from '@/services/circle-rules';
import * as tasks from '@/services/firebase/tasks';
import type { TaskDoc } from '@/services/firebase/types';
import { readCache, writeCache } from '@/services/local-cache';
import { useCircle } from '@/state/circle-context';
import { occurrenceDays } from '@/services/recurrence';
import { dayLabel } from '@/services/week';
import { toTask } from '@/state/task-mapper';

/** TaskDoc as stored in the local cache (Timestamp is not JSON-serializable). */
type CachedTaskDoc = Omit<TaskDoc, 'createdAt'> & { createdAtMs: number | null }

const cacheKey = (circleId: string) => `tasks:circle:${circleId}`

const toCached = (doc: TaskDoc): CachedTaskDoc => {
  const { createdAt, ...rest } = doc
  return { ...rest, createdAtMs: createdAt ? createdAt.toMillis() : null }
}

const fromCached = ({ createdAtMs, ...rest }: CachedTaskDoc): TaskDoc => ({
  ...rest,
  createdAt: createdAtMs === null ? null : Timestamp.fromMillis(createdAtMs),
})

type CareTasksValue = {
  tasks: Task[]
  doneIds: Set<string>
  tasksLoading: boolean
  /** Create a task. Throws on failure so the form stays open to show the error. */
  create: (input: NewTaskInput, createdByName: string) => Promise<void>
  /** The viewer may conclude tasks (`concluir-tarefas`); without it they can only report their own as done. */
  canComplete: boolean
  /** The viewer's uid and name, to tell who an awaiting report is from. */
  me: { uid: string; name: string } | null
  complete: (taskId: string) => Promise<void>
  /** The person in charge reports the task as done; a manager must confirm. */
  report: (taskId: string) => Promise<void>
  /**
   * O responsável avisa que fez a tarefa que exige comprovante, enviando a foto ou o PDF. Lança erro se o
   * envio falhar (a janela do comprovante mostra a mensagem e mantém o arquivo escolhido).
   */
  reportWithProof: (taskId: string, file: tasks.ProofFile) => Promise<void>
  /** Takes a report back: a manager returning the task to pending, or the reporter undoing it. */
  clearReport: (taskId: string) => Promise<void>
  uncomplete: (taskId: string) => Promise<void>
  rescheduleTime: (taskId: string, time: string) => Promise<void>
  /** Assign a circle member (by uid) as the responsible person. */
  assignTo: (taskId: string, assigneeId: string) => Promise<void>
  changeCategory: (taskId: string, category: TaskCategory) => Promise<void>
  remove: (taskId: string) => Promise<void>
  /** Delete a repeating task and all the later ones of its series. */
  removeSeriesFrom: (taskId: string) => Promise<void>
}

const CareTasksContext = createContext<CareTasksValue | undefined>(undefined)

/**
 * Single source of the circle's care tasks for every screen (Explore card + Cuidados), so switching
 * screens never refetches and a change made on one shows on the other at once — and, being live,
 * changes made by other circle members show up too.
 *
 * - Reads circles/{circleId}/tasks only for an active member with `ver-rotina` (the rules deny it
 *   otherwise) and only once the circle is ready (after the creator's legacy data moved in).
 * - Subscribes with `onSnapshot`: local writes show immediately (Firestore latency compensation)
 *   and are rolled back by the SDK if the server rejects them, so actions need no manual optimism.
 * - Shows the last list saved in AsyncStorage while the first snapshot is on its way.
 */
export function CareTasksProvider({ children }: { children: ReactNode }) {
  const { circle, membership, members, circleLoading } = useCircle()
  const circleId =
    !circleLoading && circle && hasPermission(membership, 'ver-rotina') ? circle.id : undefined

  const [docs, setDocs] = useState<TaskDoc[]>([])
  const [tasksLoading, setTasksLoading] = useState(circleId !== undefined)

  // Reset during render whenever the circle changes (the React "adjust state when a prop changes"
  // pattern), so the provider never shows another circle's (or account's) tasks.
  const [loadedFor, setLoadedFor] = useState(circleId)
  if (loadedFor !== circleId) {
    setLoadedFor(circleId)
    setDocs([])
    setTasksLoading(circleId !== undefined)
  }

  useEffect(() => {
    if (!circleId) return

    let active = true
    let gotSnapshot = false

    readCache<CachedTaskDoc[]>(cacheKey(circleId)).then((cached) => {
      if (!active || gotSnapshot || !cached) return
      setDocs(cached.map(fromCached))
      setTasksLoading(false)
    })

    const unsubscribe = tasks.observeTasks(
      circleId,
      (loaded, fromCache) => {
        if (!active) return
        if (loaded.length === 0 && fromCache) {
          // Offline with an empty in-memory cache: unknown, not "no tasks". Keep whatever the
          // AsyncStorage cache showed and just stop the spinner.
          setTasksLoading(false)
          return
        }
        gotSnapshot = true
        setDocs(loaded)
        setTasksLoading(false)
        void writeCache(cacheKey(circleId), loaded.map(toCached))
      },
      (e) => {
        console.warn('observeTasks failed', e)
        if (active) setTasksLoading(false)
      }
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [circleId])

  const complete = useCallback(
    async (taskId: string): Promise<void> => {
      if (!circleId) return
      try {
        await tasks.completeTask(circleId, taskId)
      } catch (e) {
        console.warn('completeTask failed', e)
      }
    },
    [circleId]
  )

  const report = useCallback(
    async (taskId: string): Promise<void> => {
      if (!circleId || !membership) return
      try {
        await tasks.reportTaskDone(circleId, taskId, { uid: membership.uid, name: membership.name })
      } catch (e) {
        console.warn('reportTaskDone failed', e)
      }
    },
    [circleId, membership]
  )

  const reportWithProof = useCallback(
    async (taskId: string, file: tasks.ProofFile): Promise<void> => {
      if (!circleId || !membership) throw new Error('No circle to report in')
      const previous = docs.find((d) => d.id === taskId)?.proof?.path
      await tasks.reportTaskWithProof(circleId, taskId, { uid: membership.uid, name: membership.name }, file, previous)
    },
    [circleId, membership, docs]
  )

  const clearReport = useCallback(
    async (taskId: string): Promise<void> => {
      if (!circleId) return
      try {
        await tasks.clearTaskReport(circleId, taskId, docs.find((d) => d.id === taskId)?.proof?.path)
      } catch (e) {
        console.warn('clearTaskReport failed', e)
      }
    },
    [circleId, docs]
  )

  const uncomplete = useCallback(
    async (taskId: string): Promise<void> => {
      if (!circleId) return
      try {
        await tasks.uncompleteTask(circleId, taskId)
      } catch (e) {
        console.warn('uncompleteTask failed', e)
      }
    },
    [circleId]
  )

  const rescheduleTime = useCallback(
    async (taskId: string, time: string): Promise<void> => {
      if (!circleId) return
      try {
        await tasks.rescheduleTaskTime(circleId, taskId, time)
      } catch (e) {
        console.warn('rescheduleTaskTime failed', e)
      }
    },
    [circleId]
  )

  const assignTo = useCallback(
    async (taskId: string, assigneeId: string): Promise<void> => {
      if (!circleId) return
      try {
        const name = members.find((m) => m.uid === assigneeId)?.name ?? ''
        await tasks.assignTask(circleId, taskId, assigneeId, name)
      } catch (e) {
        console.warn('assignTask failed', e)
      }
    },
    [circleId, members]
  )

  const changeCategory = useCallback(
    async (taskId: string, category: TaskCategory): Promise<void> => {
      if (!circleId) return
      try {
        await tasks.updateTaskCategory(circleId, taskId, category, TASK_CATEGORIES[category].icon)
      } catch (e) {
        console.warn('updateTaskCategory failed', e)
      }
    },
    [circleId]
  )

  // The snapshot drops the card at once (latency compensation) and restores it if the server refuses.
  const remove = useCallback(
    async (taskId: string): Promise<void> => {
      if (!circleId) return
      try {
        await tasks.deleteTask(circleId, taskId, docs.find((d) => d.id === taskId)?.proof?.path)
      } catch (e) {
        console.warn('deleteTask failed', e)
      }
    },
    [circleId, docs]
  )

  const create = useCallback(
    async (input: NewTaskInput, createdByName: string): Promise<void> => {
      if (!circleId || !membership) throw new Error('No circle to create the task in')
      const { recurrence, ...single } = input
      const base = {
        ...single,
        assignee: input.assigneeId ? members.find((m) => m.uid === input.assigneeId)?.name : undefined,
        icon: input.customCategory ? 'label' : TASK_CATEGORIES[input.category].icon,
        createdBy: { uid: membership.uid, name: createdByName },
      }

      if (!recurrence || recurrence.freq === 'none') {
        await tasks.createTask(circleId, base)
        return
      }

      // A repeating task is one ordinary task per day, all created together and sharing a seriesId.
      const seriesId = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
      const stored =
        recurrence.freq === 'days'
          ? { freq: 'days' as const, weeks: recurrence.weeks, days: recurrence.days }
          : { freq: recurrence.freq, weeks: recurrence.weeks }
      await tasks.createTasks(
        circleId,
        occurrenceDays(input.dayKey, recurrence).map((dayKey) => ({
          ...base,
          dayKey,
          day: dayLabel(dayKey),
          seriesId,
          recurrence: stored,
        }))
      )
    },
    [circleId, membership, members]
  )

  // Deletes a repeating task and every later one of its series (the ones before it stay).
  const removeSeriesFrom = useCallback(
    async (taskId: string): Promise<void> => {
      if (!circleId) return
      const from = docs.find((d) => d.id === taskId)
      if (!from?.seriesId) return
      const series = docs.filter((d) => d.seriesId === from.seriesId && d.dayKey >= from.dayKey)
      const ids = series.map((d) => d.id)
      const proofPaths = series.flatMap((d) => (d.proof?.path ? [d.proof.path] : []))
      try {
        await tasks.deleteTasks(circleId, ids, proofPaths)
      } catch (e) {
        console.warn('deleteTasks failed', e)
      }
    },
    [circleId, docs]
  )

  const names = useMemo(
    () => new Map(members.filter((m) => m.status === 'ativo').map((m) => [m.uid, m.name])),
    [members]
  )

  const value = useMemo<CareTasksValue>(
    () => ({
      tasks: docs.map((d) => toTask(d, names)),
      doneIds: new Set(docs.filter((d) => d.done).map((d) => d.id)),
      tasksLoading,
      canComplete: hasPermission(membership, 'concluir-tarefas'),
      me: membership ? { uid: membership.uid, name: membership.name } : null,
      create,
      complete,
      report,
      reportWithProof,
      clearReport,
      uncomplete,
      rescheduleTime,
      assignTo,
      changeCategory,
      remove,
      removeSeriesFrom,
    }),
    [docs, names, tasksLoading, membership, create, complete, report, reportWithProof, clearReport, uncomplete, rescheduleTime, assignTo, changeCategory, remove, removeSeriesFrom]
  )

  return <CareTasksContext.Provider value={value}>{children}</CareTasksContext.Provider>
}

export function useCareTasks() {
  const context = useContext(CareTasksContext)
  if (!context) {
    throw new Error('useCareTasks precisa ser usado dentro de um CareTasksProvider')
  }
  return context
}
