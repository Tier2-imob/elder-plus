import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'

import { auth, db } from './config'
import type { TaskDoc } from './types'

/**
 * Quem está fazendo a ação, gravado em `lastActionBy` nas mudanças da tarefa: as Cloud Functions que
 * mandam as notificações usam isso para não avisar a própria pessoa do que ela mesma fez.
 */
const actor = () => ({ lastActionBy: auth.currentUser?.uid ?? '' })

/** Input for a user-created task. `createdAt`/`order`/`done` are filled by `createTask`. */
export type NewTaskDoc = {
  dayKey: string
  title: string
  time: string
  day: string
  icon: string
  category: string
  customCategory?: { label: string; color: string }
  /** Set on every task of a repeating series. */
  seriesId?: string
  recurrence?: { freq: 'daily' | 'weekly' | 'days'; weeks: number; days?: number[] }
  description?: string
  /** Responsible member (uid + name at assignment time). */
  assigneeId?: string
  assignee?: string
  createdBy: { uid: string; name: string }
}

function tasksQuery(circleId: string) {
  return query(collection(db, 'circles', circleId, 'tasks'), orderBy('order', 'asc'))
}

function toTaskDoc(d: QueryDocumentSnapshot<DocumentData>): TaskDoc {
  // 'estimate': a task created on this device shows its local createdAt while the server
  // timestamp is still pending, instead of null.
  const data = d.data({ serverTimestamps: 'estimate' })
  return {
    id: d.id,
    dayKey: data.dayKey,
    title: data.title,
    time: data.time,
    day: data.day,
    icon: data.icon,
    done: data.done,
    order: data.order,
    assigneeId: data.assigneeId,
    assignee: data.assignee,
    category: data.category,
    customCategory: data.customCategory,
    seriesId: data.seriesId,
    recurrence: data.recurrence,
    awaitingBy: data.awaitingBy ?? undefined,
    awaitingAt: data.awaitingAt ?? null,
    description: data.description,
    createdAt: data.createdAt ?? null,
    createdBy: data.createdBy,
  }
}

/**
 * Subscribe to circles/{circleId}/tasks ordered by `order`. Fires right away for local writes (pending
 * server ack) and again whenever the server state changes, including edits from other devices.
 * `fromCache` is true when the snapshot did not come from the server (e.g. offline): an empty
 * cached snapshot does not mean the user has no tasks.
 */
export function observeTasks(
  circleId: string,
  onNext: (tasks: TaskDoc[], fromCache: boolean) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    tasksQuery(circleId),
    (snap) => onNext(snap.docs.map(toTaskDoc), snap.metadata.fromCache),
    onError
  )
}

/**
 * Create a task with an auto-generated id. `createdAt` is stamped by the server; the returned
 * TaskDoc carries the local time as a stand-in (`observeTasks` delivers the server value).
 * `order` is the creation time, so tasks sort by when they were created.
 */
export async function createTask(circleId: string, input: NewTaskDoc): Promise<TaskDoc> {
  const order = Date.now()
  // Firestore rejects `undefined` values, so optional fields are only written when present.
  const data = {
    dayKey: input.dayKey,
    title: input.title,
    time: input.time,
    day: input.day,
    icon: input.icon,
    category: input.category,
    order,
    done: false,
    createdBy: input.createdBy,
    ...(input.customCategory ? { customCategory: input.customCategory } : {}),
    ...(input.seriesId ? { seriesId: input.seriesId } : {}),
    ...(input.recurrence ? { recurrence: input.recurrence } : {}),
    ...(input.description ? { description: input.description } : {}),
    ...(input.assigneeId ? { assigneeId: input.assigneeId, assignee: input.assignee ?? '' } : {}),
  }
  const ref = await addDoc(collection(db, 'circles', circleId, 'tasks'), {
    ...data,
    createdAt: serverTimestamp(),
  })
  return { id: ref.id, ...data, createdAt: Timestamp.now() }
}

/** Mark a task complete. */
export async function completeTask(circleId: string, taskId: string): Promise<void> {
  // Concluding also settles a pending report: nothing is left waiting for confirmation.
  await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), {
    done: true,
    awaitingBy: deleteField(),
    awaitingAt: deleteField(),
    ...actor(),
  })
}

/** The person in charge says the task is done; a manager still has to confirm it (see firestore.rules). */
export async function reportTaskDone(
  circleId: string,
  taskId: string,
  by: { uid: string; name: string }
): Promise<void> {
  await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), {
    awaitingBy: { uid: by.uid, name: by.name },
    awaitingAt: serverTimestamp(),
    ...actor(),
  })
}

/** Takes the report back (the manager returns the task to pending, or the reporter undoes it). */
export async function clearTaskReport(circleId: string, taskId: string): Promise<void> {
  await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), {
    awaitingBy: deleteField(),
    awaitingAt: deleteField(),
    ...actor(),
  })
}

/** Unmark a task complete (revert to pending). */
export async function uncompleteTask(circleId: string, taskId: string): Promise<void> {
  await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), { done: false, ...actor() })
}

/** Move a task to a new time (postpone). */
export async function rescheduleTaskTime(
  circleId: string,
  taskId: string,
  time: string
): Promise<void> {
  await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), { time, ...actor() })
}

/** Assign a family member as the task's responsible person. */
export async function assignTask(
  circleId: string,
  taskId: string,
  assigneeId: string,
  assigneeName: string
): Promise<void> {
  await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), { assigneeId, assignee: assigneeName, ...actor() })
}

/** Change a task's category; the icon follows it (TASK_CATEGORIES[category].icon). */
export async function updateTaskCategory(
  circleId: string,
  taskId: string,
  category: string,
  icon: string
): Promise<void> {
  // A built-in category replaces a custom one, so the custom name is dropped.
  await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), { category, icon, customCategory: deleteField(), ...actor() })
}

/**
 * Creates several tasks at once (a repeating series), in a single batch: all or none. `order` grows
 * with the index so the tasks keep the order they were given.
 */
export async function createTasks(circleId: string, inputs: NewTaskDoc[]): Promise<void> {
  const base = Date.now()
  const batch = writeBatch(db)
  inputs.forEach((input, i) => {
    batch.set(doc(collection(db, 'circles', circleId, 'tasks')), {
      dayKey: input.dayKey,
      title: input.title,
      time: input.time,
      day: input.day,
      icon: input.icon,
      category: input.category,
      order: base + i,
      done: false,
      createdBy: input.createdBy,
      createdAt: serverTimestamp(),
      ...(input.customCategory ? { customCategory: input.customCategory } : {}),
      ...(input.seriesId ? { seriesId: input.seriesId } : {}),
      ...(input.recurrence ? { recurrence: input.recurrence } : {}),
      ...(input.description ? { description: input.description } : {}),
      ...(input.assigneeId ? { assigneeId: input.assigneeId, assignee: input.assignee ?? '' } : {}),
    })
  })
  await batch.commit()
}

/** Deletes several tasks in one batch (the rest of a series). */
export async function deleteTasks(circleId: string, taskIds: string[]): Promise<void> {
  const batch = writeBatch(db)
  taskIds.forEach((id) => batch.delete(doc(db, 'circles', circleId, 'tasks', id)))
  await batch.commit()
}

export async function deleteTask(circleId: string, taskId: string): Promise<void> {
  await deleteDoc(doc(db, 'circles', circleId, 'tasks', taskId))
}
