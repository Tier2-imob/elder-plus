/**
 * Avisos por HORÁRIO (rodam a cada 5 minutos): tarefa chegando, tarefa atrasada, hora do medicamento e
 * dose sem registro. Aqui só se decide, sem tocar no banco, QUEM está no ponto de ser avisado; a
 * função agendada (runtime/) confere se a dose já foi registrada e se o aviso já foi mandado.
 */
import { slotsOn, type PosologyMed } from '../../../src/services/posology.ts'
import { activeMembers, clip, managersOf, merge, toEach, withPermission } from './members.ts'
import { localParts, parseMinutes } from './time.ts'
import type { Member, Note, Outgoing } from './types.ts'

const text = (title: string, body: string) => ({ title, body })
const APP = 'Elder+'

/** Quantos minutos antes do horário avisa que a tarefa está chegando. */
export const TASK_SOON_MINUTES = 30
/** Depois de quantos minutos sem concluir a tarefa é considerada atrasada (e até quando ainda avisa). */
export const TASK_LATE_AFTER = 30
export const TASK_LATE_UNTIL = 240
/** A hora do remédio avisa durante os 30 primeiros minutos do horário (a primeira rodada que pegar). */
export const DOSE_NOW_WINDOW = 30
/** Dose sem registro: avisa de 1 h até 4 h depois do horário. */
export const DOSE_MISSED_AFTER = 60
export const DOSE_MISSED_UNTIL = 240

// ─── Tarefas ───────────────────────────────────────────────────────────────────

export type ReminderTask = {
  id: string
  circleId: string
  title?: string
  time?: string
  done?: boolean
  assigneeId?: string
  awaitingBy?: { uid?: string } | null
}

export type TaskReminder = { task: ReminderTask; kind: 'soon' | 'late'; key: string }

/** Tarefas de HOJE que estão no ponto de um aviso (`soon` ou `late`). `nowMinutes`: minuto do dia em Brasília. */
export function dueTaskReminders(tasks: ReminderTask[], dayKey: string, nowMinutes: number): TaskReminder[] {
  const out: TaskReminder[] = []
  for (const task of tasks) {
    if (task.done) continue
    const at = parseMinutes(task.time)
    if (at === null) continue
    const until = at - nowMinutes
    // Com responsável, o aviso vai a ele; sem responsável, aos gerentes (ver planTaskReminder).
    if (until > 0 && until <= TASK_SOON_MINUTES) {
      out.push({ task, kind: 'soon', key: `tarefa_${task.circleId}_${task.id}_${dayKey}_soon` })
    }
    const late = nowMinutes - at
    // Já avisada como feita (aguarda confirmação) não é atraso: o gerente já foi avisado disso.
    if (!task.awaitingBy && late >= TASK_LATE_AFTER && late < TASK_LATE_UNTIL) {
      out.push({ task, kind: 'late', key: `tarefa_${task.circleId}_${task.id}_${dayKey}_late` })
    }
  }
  return out
}

export function planTaskReminder(reminder: TaskReminder, members: Member[]): Outgoing[] {
  const { task, kind } = reminder
  const assignee = withPermission(members, 'ver-rotina').filter((m) => m.uid === task.assigneeId)
  // Tarefa sem responsável: o aviso de horário vai só aos gerentes (não ao círculo inteiro).
  const unassigned = !task.assigneeId
  const n: Note =
    kind === 'soon'
      ? {
          category: 'tarefas',
          urgent: false,
          route: '/care',
          neutral: text(APP, unassigned ? 'Há uma tarefa chegando' : 'Você tem uma tarefa chegando'),
          detailed: text(`Tarefa às ${task.time}`, clip(task.title, 100)),
        }
      : {
          category: 'tarefas',
          urgent: false,
          route: '/care',
          neutral: text(APP, 'Uma tarefa está atrasada'),
          detailed: text('Tarefa atrasada', `${clip(task.title, 80)} · era para as ${task.time}`),
        }
  if (kind === 'soon') return unassigned ? toEach(managersOf(members), n) : toEach(assignee, n)
  // Atrasada: o responsável e os gerentes.
  return merge(toEach(assignee, n), toEach(managersOf(members), n))
}

// ─── Medicamentos ──────────────────────────────────────────────────────────────

export type ReminderMed = PosologyMed & {
  id: string
  circleId: string
  name?: string
  /** Quando o medicamento foi cadastrado (ms desde 1970); antes disso nenhuma dose é esperada. */
  createdAtMs?: number | null
}

export type DoseReminder = { med: ReminderMed; time: string; kind: 'now' | 'missed'; key: string; doseId: string }

/** O id do documento de dose: o mesmo do app (`doseId` em services/firebase/medications.ts). */
export const doseDocId = (medId: string, date: string, time: string) => `${medId}_${date}_${time.replace(':', '')}`

/**
 * Horários de remédio de HOJE no ponto de um aviso: "hora de tomar" (nos primeiros 30 min) ou "dose sem
 * registro" (de 1 h a 4 h depois). Falta ainda conferir se a dose já foi registrada (`doseId`).
 */
export function dueDoseReminders(meds: ReminderMed[], now: Date): DoseReminder[] {
  const { dayKey, minutes } = localParts(now)
  const out: DoseReminder[] = []
  for (const med of meds) {
    const createdDay = med.createdAtMs ? localParts(new Date(med.createdAtMs)) : null
    for (const slot of slotsOn({ ...med, createdDay: createdDay?.dayKey ?? med.createdDay }, dayKey)) {
      const at = parseMinutes(slot.time)
      if (at === null) continue
      // Cadastrado hoje depois do horário: aquela dose nunca foi esperada.
      if (createdDay && createdDay.dayKey === dayKey && createdDay.minutes > at) continue
      const late = minutes - at
      const base = { med, time: slot.time, doseId: doseDocId(med.id, dayKey, slot.time) }
      if (late >= 0 && late < DOSE_NOW_WINDOW) {
        out.push({ ...base, kind: 'now', key: `dose_${med.circleId}_${base.doseId}_now` })
      } else if (late >= DOSE_MISSED_AFTER && late < DOSE_MISSED_UNTIL) {
        out.push({ ...base, kind: 'missed', key: `dose_${med.circleId}_${base.doseId}_missed` })
      }
    }
  }
  return out
}

/** Hora do remédio e dose sem registro: urgentes, vão para quem vê a saúde do círculo. */
export function planDoseReminder(reminder: DoseReminder, members: Member[]): Outgoing[] {
  const { med, time, kind } = reminder
  const n: Note =
    kind === 'now'
      ? {
          category: 'medicamentos',
          urgent: true,
          route: '/care',
          neutral: text(APP, 'Hora do medicamento'),
          detailed: text('Hora do medicamento', `${clip(med.name, 60)} às ${time}`),
        }
      : {
          category: 'medicamentos',
          urgent: true,
          route: '/care',
          neutral: text(APP, 'Uma dose ainda não foi registrada'),
          detailed: text('Dose sem registro', `${clip(med.name, 60)} das ${time} não foi registrada`),
        }
  return toEach(withPermission(activeMembers(members), 'ver-saude'), n)
}
