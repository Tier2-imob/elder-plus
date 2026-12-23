/**
 * Cloud Functions do Elder+: notificações push.
 *
 *  - Por EVENTO (algo foi criado, mudou ou saiu do banco): recados, tarefas, medicamentos, membros,
 *    emergência. Quem recebe é decidido em core/planners.ts.
 *  - Por HORÁRIO (a cada 5 minutos): tarefa chegando ou atrasada, hora do remédio e dose sem registro
 *    (core/reminders.ts); e, uma vez por dia, o lembrete de conta sem contato de emergência.
 *
 * Região: southamerica-east1, a mesma do Firestore (as funções de Firestore exigem a mesma região).
 */
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { setGlobalOptions } from 'firebase-functions/v2'
import {
  onDocumentCreated,
  onDocumentDeleted,
  onDocumentUpdated,
  onDocumentWritten,
} from 'firebase-functions/v2/firestore'
import { onSchedule } from 'firebase-functions/v2/scheduler'

import { localParts, TIME_ZONE } from './core/time.ts'
import {
  planContactsChanged,
  planDirectNote,
  planEmergency,
  planIncompleteAccount,
  planMedicationChange,
  planMemberCreated,
  planMemberDeleted,
  planMemberUpdated,
  planNote,
  planStockLow,
  planTaskCreated,
  planTaskUpdated,
  type MedData,
  type MemberData,
  type TaskData,
} from './core/planners.ts'
import {
  dueDoseReminders,
  dueTaskReminders,
  planDoseReminder,
  planTaskReminder,
  type ReminderMed,
  type ReminderTask,
} from './core/reminders.ts'
import { merge } from './core/members.ts'
import type { Outgoing } from './core/types.ts'
import { deliver } from './runtime/send.ts'
import { deleteFile, overCount, overStorage, trim, trimProof } from './runtime/limits.ts'
import { circleIsActive, claim, loadMembers } from './runtime/store.ts'

initializeApp()
setGlobalOptions({ region: 'southamerica-east1', maxInstances: 5 })

type Doc = Record<string, unknown>

/**
 * Roda um aviso por evento: reserva o id do evento (o Firestore pode entregá-lo duas vezes), monta a
 * lista de quem recebe e envia. Erros são só registrados: tentar de novo repetiria avisos.
 */
async function handle(eventId: string, plan: () => Promise<Outgoing[]>): Promise<void> {
  try {
    if (!(await claim(`evento_${eventId}`))) return
    const items = await plan()
    const result = await deliver(items)
    console.log('notificacoes: evento', eventId, result)
  } catch (e) {
    console.error('notificacoes: erro no evento', eventId, e)
  }
}

// ─── Mural ─────────────────────────────────────────────────────────────────────

export const aoCriarRecado = onDocumentCreated('circles/{circleId}/notes/{noteId}', (event) =>
  handle(event.id, async () => {
    const note = event.data?.data()
    if (!note) return []
    return planNote(note, event.params.circleId, await loadMembers(event.params.circleId))
  })
)

export const aoCriarRecadoDireto = onDocumentCreated('circles/{circleId}/directNotes/{noteId}', (event) =>
  handle(event.id, async () => {
    const note = event.data?.data()
    if (!note) return []
    return planDirectNote(note, event.params.circleId, await loadMembers(event.params.circleId))
  })
)

// ─── Tarefas ───────────────────────────────────────────────────────────────────

export const aoCriarTarefa = onDocumentCreated('circles/{circleId}/tasks/{taskId}', (event) =>
  handle(event.id, async () => {
    const task = event.data?.data() as TaskData | undefined
    if (!task?.assigneeId) return []
    return planTaskCreated(task, await loadMembers(event.params.circleId))
  })
)

export const aoMudarTarefa = onDocumentUpdated('circles/{circleId}/tasks/{taskId}', (event) =>
  handle(event.id, async () => {
    const before = event.data?.before.data() as TaskData | undefined
    const after = event.data?.after.data() as TaskData | undefined
    if (!before || !after) return []
    return planTaskUpdated(before, after, await loadMembers(event.params.circleId))
  })
)

// ─── Medicamentos ──────────────────────────────────────────────────────────────

export const aoCriarMedicamento = onDocumentCreated('circles/{circleId}/medications/{medId}', (event) =>
  handle(event.id, async () => {
    const med = event.data?.data() as MedData | undefined
    if (!med) return []
    return planMedicationChange(null, med, await loadMembers(event.params.circleId))
  })
)

export const aoMudarMedicamento = onDocumentUpdated('circles/{circleId}/medications/{medId}', (event) =>
  handle(event.id, async () => {
    const before = event.data?.before.data() as MedData | undefined
    const after = event.data?.after.data() as MedData | undefined
    if (!before || !after) return []
    const members = await loadMembers(event.params.circleId)
    return merge(planMedicationChange(before, after, members), planStockLow(before, after, members))
  })
)

// ─── Família e círculo ─────────────────────────────────────────────────────────

export const aoEntrarMembro = onDocumentCreated('circles/{circleId}/members/{uid}', (event) =>
  handle(event.id, async () => {
    const member = event.data?.data() as MemberData | undefined
    if (!member) return []
    return planMemberCreated({ ...member, uid: event.params.uid }, await loadMembers(event.params.circleId))
  })
)

export const aoMudarMembro = onDocumentUpdated('circles/{circleId}/members/{uid}', (event) =>
  handle(event.id, async () => {
    const before = event.data?.before.data() as MemberData | undefined
    const after = event.data?.after.data() as MemberData | undefined
    if (!before || !after) return []
    return planMemberUpdated(before, { ...after, uid: event.params.uid })
  })
)

export const aoSairMembro = onDocumentDeleted('circles/{circleId}/members/{uid}', (event) =>
  handle(event.id, async () => {
    const before = event.data?.data() as MemberData | undefined
    if (!before) return []
    const db = getFirestore()
    const { circleId, uid } = event.params
    const [circle, user] = await Promise.all([db.doc(`circles/${circleId}`).get(), db.doc(`users/${uid}`).get()])
    const data = (user.data() ?? {}) as Doc
    const ids = Array.isArray(data.circleIds) ? data.circleIds : typeof data.circleId === 'string' ? [data.circleId] : []
    return planMemberDeleted({ ...before, uid }, { circleExists: circle.exists, stale: ids.includes(circleId) })
  })
)

/** Círculo excluído: apaga o que sobrou dentro dele (por exemplo, os alertas de emergência). */
export const aoExcluirCirculo = onDocumentDeleted('circles/{circleId}', async (event) => {
  try {
    await getFirestore().recursiveDelete(getFirestore().doc(`circles/${event.params.circleId}`))
  } catch (e) {
    console.error('notificacoes: limpeza do círculo falhou', event.params.circleId, e)
  }
})

// ─── Emergência ────────────────────────────────────────────────────────────────

export const aoAcionarEmergencia = onDocumentCreated('circles/{circleId}/emergencyEvents/{eventId}', (event) =>
  handle(event.id, async () => {
    const data = event.data?.data()
    if (!data) return []
    return planEmergency(data, await loadMembers(event.params.circleId))
  })
)

/** Contatos de emergência alterados: o círculo é avisado (no máximo uma vez por hora por pessoa). */
export const aoMudarContatos = onDocumentWritten('users/{uid}/emergencyContacts/{contactId}', (event) =>
  handle(event.id, async () => {
    const { uid } = event.params
    const now = new Date()
    const { dayKey, hour } = localParts(now)
    if (!(await claim(`contatos_${uid}_${dayKey}_${hour}`))) return []
    const db = getFirestore()
    const user = ((await db.doc(`users/${uid}`).get()).data() ?? {}) as Doc
    const ids = Array.isArray(user.circleIds) ? (user.circleIds as string[]) : []
    const lists: Outgoing[][] = []
    for (const circleId of ids) {
      if (!(await circleIsActive(circleId))) continue
      lists.push(planContactsChanged({ uid, name: typeof user.name === 'string' ? user.name : undefined }, await loadMembers(circleId)))
    }
    return merge(...lists)
  })
)

// ─── Por horário ───────────────────────────────────────────────────────────────

/** `circles/{id}/...` (e não o legado `users/{uid}/...`)? Devolve o id do círculo. */
function circleOf(ref: FirebaseFirestore.DocumentReference): string | null {
  const parent = ref.parent.parent
  return parent && parent.parent.id === 'circles' ? parent.id : null
}

async function taskReminders(now: Date): Promise<Outgoing[]> {
  const { dayKey, minutes } = localParts(now)
  const snap = await getFirestore().collectionGroup('tasks').where('dayKey', '==', dayKey).get()
  const tasks: ReminderTask[] = []
  for (const d of snap.docs) {
    const circleId = circleOf(d.ref)
    if (circleId) tasks.push({ ...(d.data() as Omit<ReminderTask, 'id' | 'circleId'>), id: d.id, circleId })
  }
  const due = dueTaskReminders(tasks, dayKey, minutes)
  const out: Outgoing[] = []
  const members = new Map<string, Awaited<ReturnType<typeof loadMembers>> | null>()
  for (const reminder of due) {
    const circleId = reminder.task.circleId
    if (!members.has(circleId)) members.set(circleId, (await circleIsActive(circleId)) ? await loadMembers(circleId) : null)
    const list = members.get(circleId)
    if (!list) continue
    if (!(await claim(reminder.key))) continue
    out.push(...planTaskReminder(reminder, list))
  }
  return out
}

async function doseReminders(now: Date): Promise<Outgoing[]> {
  const db = getFirestore()
  const snap = await db.collectionGroup('medications').get()
  const meds: ReminderMed[] = []
  for (const d of snap.docs) {
    const circleId = circleOf(d.ref)
    if (!circleId) continue
    const data = d.data()
    const created = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : null
    meds.push({
      id: d.id,
      circleId,
      name: data.name,
      times: Array.isArray(data.times) ? data.times : [],
      amounts: data.amounts ?? undefined,
      schedule: data.schedule ?? undefined,
      createdAtMs: created,
    })
  }
  const due = dueDoseReminders(meds, now)
  if (due.length === 0) return []

  // Dose já registrada (tomou, não tomou ou atrasou) não gera aviso.
  const refs = due.map((r) => db.doc(`circles/${r.med.circleId}/medicationDoses/${r.doseId}`))
  const docs = await db.getAll(...refs)
  const out: Outgoing[] = []
  const members = new Map<string, Awaited<ReturnType<typeof loadMembers>> | null>()
  for (const [i, reminder] of due.entries()) {
    if (docs[i].exists) continue
    const circleId = reminder.med.circleId
    if (!members.has(circleId)) members.set(circleId, (await circleIsActive(circleId)) ? await loadMembers(circleId) : null)
    const list = members.get(circleId)
    if (!list) continue
    if (!(await claim(reminder.key))) continue
    out.push(...planDoseReminder(reminder, list))
  }
  return out
}

/** A cada 5 minutos: tarefas chegando ou atrasadas, hora do remédio e dose sem registro. */
export const lembretes = onSchedule({ schedule: 'every 5 minutes', timeZone: TIME_ZONE, timeoutSeconds: 120 }, async () => {
  const now = new Date()
  try {
    const items = [...(await taskReminders(now)), ...(await doseReminders(now))]
    const result = await deliver(items, now)
    console.log('notificacoes: lembretes', { itens: items.length, ...result })
  } catch (e) {
    console.error('notificacoes: erro nos lembretes', e)
  }
})

/** Todo dia às 10h: quem criou a conta há 1 dia e ainda não cadastrou contato de emergência recebe um lembrete (uma vez). */
export const contaIncompleta = onSchedule({ schedule: '0 10 * * *', timeZone: TIME_ZONE }, async () => {
  const db = getFirestore()
  const now = Date.now()
  try {
    const snap = await db
      .collection('users')
      .where('createdAt', '>=', Timestamp.fromMillis(now - 48 * 3_600_000))
      .where('createdAt', '<', Timestamp.fromMillis(now - 24 * 3_600_000))
      .get()
    const items: Outgoing[] = []
    for (const user of snap.docs) {
      const contacts = await user.ref.collection('emergencyContacts').limit(1).get()
      if (!contacts.empty) continue
      if (!(await claim(`conta_${user.id}`))) continue
      items.push(...planIncompleteAccount(user.id))
    }
    console.log('notificacoes: conta incompleta', await deliver(items))
  } catch (e) {
    console.error('notificacoes: erro no lembrete de conta', e)
  }
})

// ─── Limites de uso por círculo ────────────────────────────────────────────────
//
// O app confere antes de criar (src/services/firebase/usage.ts); estas funções são a garantia de fato:
// se um círculo passou do teto (corrida entre dois aparelhos, app adulterado), o item recém-criado é
// removido. Os números ficam em src/services/circle-limits.ts. Erros são só registrados.

export const limiteTarefas = onDocumentCreated('circles/{circleId}/tasks/{taskId}', async (event) => {
  try {
    if (event.data && (await overCount(event.params.circleId, 'tasks'))) await trim(event.data.ref, 'tarefas')
  } catch (e) {
    console.error('limites: erro em tarefas', e)
  }
})

export const limiteMedicamentos = onDocumentCreated('circles/{circleId}/medications/{medicationId}', async (event) => {
  try {
    if (event.data && (await overCount(event.params.circleId, 'medications'))) await trim(event.data.ref, 'medicamentos')
  } catch (e) {
    console.error('limites: erro em medicamentos', e)
  }
})

export const limiteDocumentos = onDocumentCreated('circles/{circleId}/documents/{docId}', async (event) => {
  try {
    const snap = event.data
    if (!snap) return
    const { circleId } = event.params
    if ((await overCount(circleId, 'documents')) || (await overStorage(circleId))) {
      const path = snap.data().storagePath
      if (typeof path === 'string' && path) await deleteFile(path)
      await trim(snap.ref, 'documentos ou armazenamento')
    }
  } catch (e) {
    console.error('limites: erro em documentos', e)
  }
})

/** Um comprovante recém-anexado a uma tarefa que deixou o círculo acima do teto de armazenamento. */
export const limiteComprovantes = onDocumentUpdated('circles/{circleId}/tasks/{taskId}', async (event) => {
  try {
    const before = event.data?.before.data() as Doc | undefined
    const after = event.data?.after.data() as Doc | undefined
    const path = (after?.proof as { path?: unknown } | undefined)?.path
    if (!event.data || typeof path !== 'string' || path === (before?.proof as { path?: unknown } | undefined)?.path) return
    if (await overStorage(event.params.circleId)) await trimProof(event.data.after.ref, path)
  } catch (e) {
    console.error('limites: erro em comprovantes', e)
  }
})
