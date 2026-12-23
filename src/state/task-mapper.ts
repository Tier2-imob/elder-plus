import type MaterialIcons from '@expo/vector-icons/MaterialIcons'

import { TASK_CATEGORIES, type Task, type TaskCategory } from '@/components/care/types'
import type { TaskDoc } from '@/services/firebase/types'
import { describeRecurrence, type Recurrence, type WeekdayIndex } from '@/services/recurrence'
import { dayLabel, resolveDayKey } from '@/services/week'

/** The stored recurrence of a task doc as a Recurrence (a stored series is never "none"). */
function recurrenceOf(stored: NonNullable<TaskDoc['recurrence']>): Recurrence {
  if (stored.freq === 'days') return { freq: 'days', days: (stored.days ?? []) as WeekdayIndex[], weeks: stored.weeks }
  return { freq: stored.freq, weeks: stored.weeks }
}

function isTaskCategory(value: string | undefined): value is TaskCategory {
  return value !== undefined && value in TASK_CATEGORIES
}

/**
 * Map a Firestore TaskDoc to the screen's Task. The icon cast is sound because tasks are created
 * with TASK_CATEGORIES icons, which are real MaterialIcons glyph keys.
 *
 * `names` maps active circle members (uid → current name): an assignee who left the circle (or a
 * pre-circle assignment by name only) shows as unassigned.
 */
export function toTask(doc: TaskDoc, names: Map<string, string>, now: Date = new Date()): Task {
  // Tasks saved before the app followed the calendar ('wed'…) read as that day of the current week.
  const dayKey = resolveDayKey(doc.dayKey, now)
  return {
    id: doc.id,
    dayKey,
    title: doc.title,
    time: doc.time,
    day: dayLabel(dayKey),
    icon: doc.icon as keyof typeof MaterialIcons.glyphMap,
    assigneeId: doc.assigneeId && names.has(doc.assigneeId) ? doc.assigneeId : undefined,
    assignee: doc.assigneeId ? names.get(doc.assigneeId) : undefined,
    category: isTaskCategory(doc.category) ? doc.category : undefined,
    customCategory: doc.customCategory?.label ? doc.customCategory : undefined,
    seriesId: doc.seriesId,
    repeats: doc.recurrence ? describeRecurrence(recurrenceOf(doc.recurrence), dayKey) : undefined,
    // Waiting for confirmation only while the task is not concluded.
    awaiting: !doc.done && doc.awaitingBy?.uid ? { uid: doc.awaitingBy.uid, name: doc.awaitingBy.name } : undefined,
    requireProof: doc.requireProof === true ? true : undefined,
    proof: doc.proof?.path ? doc.proof : undefined,
    createdByUid: doc.createdBy?.uid,
    description: doc.description,
    createdAt: doc.createdAt ? doc.createdAt.toDate() : null,
    createdBy: doc.createdBy?.name,
  }
}
