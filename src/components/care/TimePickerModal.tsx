import { useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'

import { PICKER_HOURS, PICKER_MINUTES, joinTime, splitTime } from '@/services/time-input'

import { CancelButton, ModalSheet } from './TaskPickers'

/**
 * Picking a time by touch: tap the hour, tap the minutes (in steps of 5), confirm. `initial` is the
 * time already chosen ("HH:MM"), if any. Typing stays available where the picker is used.
 */
export function TimePickerModal({
  title = 'Escolher horário',
  initial,
  onPick,
  onClose,
}: {
  title?: string
  initial?: string | null
  onPick: (time: string) => void
  onClose: () => void
}) {
  const start = splitTime(initial)
  const [hour, setHour] = useState<number | null>(start?.hour ?? null)
  const [minute, setMinute] = useState<number | null>(start?.minute ?? null)
  const ready = hour !== null
  const shown = joinTime(hour ?? 0, minute ?? 0)

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <ModalSheet onClose={onClose} maxHeight="92%">
        <Text className="font-hanken-extrabold text-navy text-lg">{title}</Text>
        <Text
          accessibilityLiveRegion="polite"
          className="font-hanken-extrabold text-navy text-4xl text-center my-3"
          style={{ opacity: ready ? 1 : 0.35 }}
        >
          {ready ? shown : '--:--'}
        </Text>

        <Text className="font-hanken-bold text-muted text-[13px] uppercase tracking-wide mb-2">Hora</Text>
        <Grid>
          {PICKER_HOURS.map((h) => (
            <Cell
              key={h}
              label={String(h).padStart(2, '0')}
              spoken={`${h} horas`}
              active={hour === h}
              onPress={() => setHour(h)}
            />
          ))}
        </Grid>

        <Text className="font-hanken-bold text-muted text-[13px] uppercase tracking-wide mt-3 mb-2">Minutos</Text>
        <Grid>
          {PICKER_MINUTES.map((m) => (
            <Cell
              key={m}
              label={String(m).padStart(2, '0')}
              spoken={`${m} minutos`}
              active={minute === m}
              onPress={() => setMinute(m)}
            />
          ))}
        </Grid>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ready ? `Confirmar ${shown}` : 'Confirmar horário'}
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={() => hour !== null && onPick(joinTime(hour, minute ?? 0))}
          className="min-h-[52px] mt-5 items-center justify-center rounded-2xl bg-navy active:opacity-90"
          style={{ opacity: ready ? 1 : 0.45 }}
        >
          <Text className="font-hanken-bold text-base text-white">{ready ? `Confirmar ${shown}` : 'Escolha a hora'}</Text>
        </Pressable>
        <CancelButton onPress={onClose} />
      </ModalSheet>
    </Modal>
  )
}

function Grid({ children }: { children: React.ReactNode }) {
  return <View className="flex-row flex-wrap gap-2">{children}</View>
}

function Cell({ label, spoken, active, onPress }: { label: string; spoken: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className="w-[13.6%] min-h-[44px] items-center justify-center rounded-xl active:opacity-70"
      style={{ backgroundColor: active ? '#11375C' : 'rgba(17,55,92,0.07)' }}
    >
      <Text className="font-hanken-bold text-[15px]" style={{ color: active ? '#FFFFFF' : '#11375C' }}>
        {label}
      </Text>
    </Pressable>
  )
}
