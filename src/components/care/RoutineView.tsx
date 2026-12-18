import { useMemo } from 'react'
import { Text, View } from 'react-native'

import MaterialIcons from '@expo/vector-icons/MaterialIcons'

import { useToday } from '@/hooks/useToday'
import { dayLabel, nextDays, parseDateKey } from '@/services/week'
import { useCareTasks } from '@/state/care-tasks-context'

import { MedicationDoseRows } from './MedicationDoseRows'
import { TaskCard } from './TaskCard'
import { type FamilyMember, type Medication, type Task, type TaskCategory } from './types'
import { slotsOn } from '@/services/posology'
import { useColors } from '@/theme/theme-context'

// Tasks of a day in time order. Times are zero-padded "HH:MM", so string order is time order.
function byDay(tasks: Task[], dayKey: string) {
  return tasks.filter((t) => t.dayKey === dayKey).sort((a, b) => a.time.localeCompare(b.time))
}

type ToggleProps = {
  tasks: Task[]
  doneIds: Set<string>
  members: FamilyMember[]
  onToggleDone: (id: string) => void
  onReschedule: (id: string, time: string) => void
  onAssign: (id: string, assignee: string) => void
  onChangeCategory: (id: string, category: TaskCategory) => void
  onDelete: (id: string) => void
  /** Viewer without `editar-rotina`. */
  readOnly?: boolean
  /** The medications (only when the viewer may see health): their doses show up on the days they are due. */
  medications?: Medication[]
  /** The viewer may register doses (`editar-saude`). */
  canRecordDoses?: boolean
  onRecordDose?: (medicationId: string, time: string, taken: boolean) => void
}

export function RoutineView({
  tasks,
  doneIds,
  members,
  onToggleDone,
  onReschedule,
  onAssign,
  onChangeCategory,
  onDelete,
  readOnly = false,
  medications = [],
  canRecordDoses = false,
  onRecordDose,
}: ToggleProps) {
  const colors = useColors()
  // Hoje e os 6 dias seguintes (uma semana a partir de hoje); avança sozinho quando o dia muda.
  const todayKey = useToday()
  const week = useMemo(() => nextDays(parseDateKey(todayKey) ?? new Date(), 7), [todayKey])

  const cardProps = (task: Task) => ({
    task,
    done: doneIds.has(task.id),
    members,
    onToggleDone: () => onToggleDone(task.id),
    onReschedule: (time: string) => onReschedule(task.id, time),
    onAssign: (assignee: string) => onAssign(task.id, assignee),
    onChangeCategory: (category: TaskCategory) => onChangeCategory(task.id, category),
    onDelete: () => onDelete(task.id),
    readOnly,
  })

  // Tasks the person in charge reported as done: whoever may conclude has to confirm them.
  const { canComplete } = useCareTasks()
  const awaitingCount = tasks.filter((t) => t.awaiting).length

  // Tasks on a date after these 7 days (the calendar lets you pick any day of the year): listed below.
  const lastDay = week[week.length - 1].key
  const later = [...new Set(tasks.filter((t) => t.dayKey > lastDay).map((t) => t.dayKey))].sort()

  return (
    <View>
      {canComplete && awaitingCount > 0 ? (
        <View
          accessible
          accessibilityRole="alert"
          className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5 mb-5"
          style={{ backgroundColor: colors.warnTint(0.12) }}
        >
          <MaterialIcons name="hourglass-top" size={22} color={colors.warn} />
          <Text className="flex-1 font-hanken-bold text-[15px] leading-[21px]" style={{ color: colors.warn }}>
            {awaitingCount === 1
              ? '1 tarefa aguarda a sua confirmação.'
              : `${awaitingCount} tarefas aguardam a sua confirmação.`}
          </Text>
        </View>
      ) : null}

      {week.map((day) => {
        const dayTasks = byDay(tasks, day.key)
        const isToday = day.key === todayKey
        const doseCount = medications.reduce(
          (n, m) =>
            n +
            slotsOn({ times: m.times, amounts: m.amounts, schedule: m.schedule, createdDay: m.createdDay }, day.key).length,
          0
        )

        return (
          <View key={day.key} className="mb-6">
            {/* Cabeçalho do dia */}
            <View className="flex-row items-center gap-3 mb-3">
              <View
                className="w-11 h-11 rounded-2xl items-center justify-center"
                style={{ backgroundColor: isToday ? colors.heading : colors.tint(0.07) }}
              >
                <Text
                  className="font-hanken-extrabold text-base"
                  style={{ color: isToday ? colors.onPrimary : colors.heading }}
                >
                  {day.date}
                </Text>
              </View>
              <View>
                <Text className="font-hanken-bold text-heading text-base">
                  {isToday ? `Hoje — ${day.full}` : day.full}
                </Text>
                <Text className="font-hanken text-muted text-xs">
                  {dayTasks.length === 0 && doseCount === 0
                    ? 'Sem tarefas'
                    : [
                        dayTasks.length > 0 ? `${dayTasks.length} tarefa${dayTasks.length > 1 ? 's' : ''}` : null,
                        doseCount > 0 ? `${doseCount} dose${doseCount > 1 ? 's' : ''} de medicamento` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </Text>
              </View>
            </View>

            <MedicationDoseRows
              medications={medications}
              dayKey={day.key}
              todayKey={todayKey}
              canRecord={canRecordDoses}
              onRecordDose={(id, time, taken) => onRecordDose?.(id, time, taken)}
            />

            {dayTasks.length === 0 && doseCount === 0 ? (
              <View
                className="rounded-2xl border border-hairline py-4 px-5"
                style={{ backgroundColor: colors.tint(0.03) }}
              >
                <Text className="font-hanken text-muted text-sm">Nenhuma tarefa agendada.</Text>
              </View>
            ) : (
              dayTasks.map((task) => <TaskCard key={task.id} {...cardProps(task)} />)
            )}
          </View>
        )
      })}

      {later.length > 0 ? (
        <View className="mt-2">
          <Text accessibilityRole="header" className="font-hanken-bold text-heading text-2xl mb-3">
            Mais adiante
          </Text>
          {later.map((dayKey) => (
            <View key={dayKey} className="mb-4">
              <Text className="font-hanken-bold text-heading text-base mb-3">{dayLabel(dayKey)}</Text>
              {byDay(tasks, dayKey).map((task) => (
                <TaskCard key={task.id} {...cardProps(task)} />
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
