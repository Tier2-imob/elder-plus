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
  getDocs,
} from 'firebase/firestore'
import { deleteObject, getBytes, ref as storageRef, uploadBytes } from 'firebase/storage'

import { MAX_DOCUMENT_BYTES, isDocumentType, safeFileName } from '@/services/documents'

import { auth, db, storage } from './config'
import { assertCanAdd, assertCanStore } from './usage'
import type { TaskDoc, TaskProof } from './types'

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
  /** O responsável (sem permissão de concluir) precisa anexar comprovante para avisar que fez. */
  requireProof?: boolean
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
    requireProof: data.requireProof === true ? true : undefined,
    proof: data.proof?.path ? (data.proof as TaskProof) : undefined,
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
  await assertCanAdd(circleId, 'tasks')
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
    ...(input.requireProof ? { requireProof: true } : {}),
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

/**
 * Takes the report back (the manager returns the task to pending, or the reporter undoes it). O
 * comprovante, se houver, é apagado: o arquivo primeiro (a regra do Storage olha a tarefa) e depois o campo.
 */
export async function clearTaskReport(circleId: string, taskId: string, proofPath?: string): Promise<void> {
  if (proofPath) await removeProofFile(proofPath)
  await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), {
    awaitingBy: deleteField(),
    awaitingAt: deleteField(),
    proof: deleteField(),
    ...actor(),
  })
}

// ─── Comprovante de conclusão (foto ou PDF) ─────────────────────────────────────

/** O arquivo escolhido pelo responsável (já no aparelho). */
export type ProofFile = { localUri: string; fileName: string; contentType: string; size: number }

/** Apaga o arquivo do comprovante; arquivo que já não existe não é erro. */
async function removeProofFile(path: string): Promise<void> {
  try {
    await deleteObject(storageRef(storage, path))
  } catch (e) {
    if ((e as { code?: string }).code !== 'storage/object-not-found') throw e
  }
}

/**
 * O responsável avisa que fez a tarefa, com o comprovante. O arquivo vai primeiro (a regra do Storage
 * confere que a tarefa exige comprovante e que quem envia é o responsável); se o aviso não puder ser
 * gravado, o arquivo enviado é removido. Um comprovante anterior (de um aviso desfeito antes) é apagado.
 */
export async function reportTaskWithProof(
  circleId: string,
  taskId: string,
  by: { uid: string; name: string },
  file: ProofFile,
  previousProofPath?: string
): Promise<void> {
  if (file.size > MAX_DOCUMENT_BYTES) throw new Error('proof-too-large')
  if (!isDocumentType(file.contentType)) throw new Error('proof-bad-type')
  await assertCanStore(circleId, file.size)
  const fileName = `${Date.now()}-${safeFileName(file.fileName)}`.slice(0, 120)
  const path = `circles/${circleId}/tasks/${taskId}/proof/${fileName}`
  const fileRef = storageRef(storage, path)

  const blob = await (await fetch(file.localUri)).blob()
  await uploadBytes(fileRef, blob, { contentType: file.contentType })
  try {
    await updateDoc(doc(db, 'circles', circleId, 'tasks', taskId), {
      awaitingBy: { uid: by.uid, name: by.name },
      awaitingAt: serverTimestamp(),
      proof: { path, fileName, contentType: file.contentType, size: blob.size },
      ...actor(),
    })
  } catch (e) {
    await deleteObject(fileRef).catch(() => undefined)
    throw e
  }
  if (previousProofPath && previousProofPath !== path) await removeProofFile(previousProofPath).catch(() => undefined)
}

/**
 * Baixa o comprovante pelo SDK (com o login da pessoa, passando pela regra do Storage: só vê quem criou
 * a tarefa e quem conclui tarefas). Não se usa link de download, que vale para quem o tiver.
 */
export async function downloadTaskProof(proof: Pick<TaskProof, 'path'>): Promise<Uint8Array> {
  return new Uint8Array(await getBytes(storageRef(storage, proof.path), MAX_DOCUMENT_BYTES))
}

/** Exclusão definitiva do círculo: apaga os comprovantes de todas as tarefas. */
export async function deleteAllTaskProofs(circleId: string): Promise<void> {
  const snap = await getDocs(collection(db, 'circles', circleId, 'tasks'))
  for (const d of snap.docs) {
    const path = d.data().proof?.path
    if (typeof path === 'string' && path) await removeProofFile(path)
  }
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
  await assertCanAdd(circleId, 'tasks', inputs.length)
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
      ...(input.requireProof ? { requireProof: true } : {}),
    })
  })
  await batch.commit()
}

/** Deletes several tasks in one batch (the rest of a series). */
export async function deleteTasks(circleId: string, taskIds: string[], proofPaths: string[] = []): Promise<void> {
  for (const path of proofPaths) await removeProofFile(path)
  const batch = writeBatch(db)
  taskIds.forEach((id) => batch.delete(doc(db, 'circles', circleId, 'tasks', id)))
  await batch.commit()
}

export async function deleteTask(circleId: string, taskId: string, proofPath?: string): Promise<void> {
  if (proofPath) await removeProofFile(proofPath)
  await deleteDoc(doc(db, 'circles', circleId, 'tasks', taskId))
}
