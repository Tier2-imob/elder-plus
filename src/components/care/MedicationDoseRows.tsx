import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, View } from 'react-native'

import { formatAmount, slotsOn } from '@/services/posology'

import type { Medication } from './types'
import { toneStyle, useColors, type Tone } from '@/theme/theme-context'

type Status = 'tomou' | 'atrasou' | 'nao-tomou' | 'pendente' | 'sem-registro' | 'futuro'

const CHIP: Record<Exclude<Status, 'futuro' | 'pendente'>, { label: string; tone: Tone }> = {
  tomou: { label: 'Tomou', tone: 'success' },
  atrasou: { label: 'Tomou com atraso', tone: 'warn' },
  'nao-tomou': { label: 'Pulou', tone: 'danger' },
  'sem-registro': { label: 'Sem registro', tone: 'muted' },
}

/** The registered state of a dose on a day, from what the medication carries (today + the last days). */
function statusOf(
  medication: Medication,
  dayKey: string,
  time: string,
  todayKey: string,
  nowTime: string
): Status {
  if (dayKey > todayKey) return 'futuro'
  const logged = [...medication.today, ...medication.history].find((d) => d.date === dayKey && d.time === time)
  if (logged) return logged.state
  if (dayKey < todayKey) return 'sem-registro'
  return 'pendente'
}

/**
 * The medication doses due on one day of the routine, as light rows above the day's tasks: the
 * medication, the time and amount, and what became of the dose. Today's pending doses have a "Tomei"
 * button (for whoever may register doses); past doses nobody registered read "Sem registro".
 */
export function MedicationDoseRows({
  medications,
  dayKey,
  todayKey,
  canRecord,
  onRecordDose,
}: {
  medications: Medication[]
  dayKey: string
  todayKey: string
  canRecord: boolean
  onRecordDose: (medicationId: string, time: string, taken: boolean) => void
}) {
  const colors = useColors()
  const now = new Date()
  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

  const rows = medications
    .flatMap((medication) =>
      slotsOn(
        { times: medication.times, amounts: medication.amounts, schedule: medication.schedule, createdDay: medication.createdDay },
        dayKey
      ).map((slot) => ({ medication, ...slot }))
    )
    .sort((a, b) => a.time.localeCompare(b.time) || a.medication.name.localeCompare(b.medication.name))

  if (rows.length === 0) return null

  return (
    <View className="mb-3">
      {rows.map(({ medication, time, amount }) => {
        const status = statusOf(medication, dayKey, time, todayKey, nowTime)
        const chip = status === 'pendente' || status === 'futuro' ? null : CHIP[status]
        const overdue = status === 'pendente' && time < nowTime
        return (
          <View
            key={`${medication.id}_${time}`}
            className="flex-row items-center gap-3 rounded-2xl px-4 py-3 mb-2"
            style={{ backgroundColor: colors.alpha(colors.terracotta, 0.08) }}
          >
            <MaterialIcons name="medication" size={22} color={colors.terracottaDark} />
            <View className="flex-1">
              <Text className="font-hanken-bold text-heading text-[15px]" numberOfLines={1}>
                {medication.name}
              </Text>
              <Text className="font-hanken text-[13px]" style={{ color: overdue ? colors.terracottaDark : colors.muted }}>
                {time} · {formatAmount(amount)} {medication.stockUnit}
                {overdue ? ' · pendente' : ''}
              </Text>
            </View>
            {chip ? (
              <View className="px-2.5 py-1 rounded-full" style={{ backgroundColor: toneStyle(colors, chip.tone).bg }}>
                <Text className="font-hanken-bold text-[12px]" style={{ color: toneStyle(colors, chip.tone).color }}>
                  {chip.label}
                </Text>
              </View>
            ) : status === 'pendente' && canRecord ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Registrar a dose das ${time} de ${medication.name} como tomada`}
                onPress={() => onRecordDose(medication.id, time, true)}
                className="min-h-[44px] px-4 flex-row items-center justify-center gap-1 rounded-xl bg-primary active:opacity-90"
              >
                <MaterialIcons name="check" size={16} color={colors.onPrimary} />
                <Text className="font-hanken-bold text-[13px] text-onPrimary">Tomei</Text>
              </Pressable>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}
