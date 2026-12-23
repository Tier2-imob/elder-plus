import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { SheetCard } from '@/components/sheet-motion'
import { sortedTimes } from '@/services/time-input'
import { readableOn } from '@/theme/palette'

import { TimePickerModal } from './TimePickerModal'
import { TASK_TIMES, type FamilyMember } from './types'
import { Modal, useColors, useTheme, type Colors } from '@/theme/theme-context'

/** Borda das pills inativas: navy suave (40%) no tema claro; no escuro, a borda forte do tema. */
export function softEdge(colors: Colors, contrast: boolean) {
  return contrast ? colors.hairline : colors.tint(0.4)
}

// Peças compartilhadas entre o TaskCard, a janela de detalhes da tarefa e os formulários
// (nova tarefa, medicamento).

export function FieldLabel({ children, optional = false }: { children: string; optional?: boolean }) {
  return (
    <Text className="font-hanken-bold text-heading text-[15px] mb-2 mt-5">
      {children}
      {optional ? <Text className="font-hanken text-muted text-[13px]"> (opcional)</Text> : null}
    </Text>
  )
}

export function FieldError({ message }: { message?: string }) {
  return message ? <Text className="font-hanken-medium text-terracottaDark text-xs mt-2">{message}</Text> : null
}

export function Chip({ label, active, onPress, color }: {
  label: string
  active: boolean
  onPress: () => void
  color?: string
}) {
  const colors = useColors()
  const { contrast } = useTheme()
  // A cor pode vir dos dados (categorias): no tema escuro ela é clareada, e o texto escolhe o que lê melhor.
  const fill = color ? colors.legible(color) : colors.primary
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className="px-3 py-2 rounded-full active:opacity-70"
      style={{
        backgroundColor: active ? fill : colors.tint(0.06),
        borderWidth: 1.4,
        borderColor: active ? fill : softEdge(colors, contrast),
      }}
    >
      <Text className="font-hanken-bold text-xs" style={{ color: active ? readableOn(fill) : colors.heading }}>{label}</Text>
    </Pressable>
  )
}

export function GhostButton({ label, icon, onPress }: { label: string; icon: string; onPress: () => void }) {
  const colors = useColors()
  const { contrast } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="flex-row items-center gap-1.5 px-3 py-2 rounded-full active:opacity-70"
      style={{ backgroundColor: colors.tint(0.06), borderWidth: 1.4, borderColor: softEdge(colors, contrast) }}
    >
      <MaterialIcons name={icon as never} size={14} color={colors.heading} />
      <Text className="font-hanken-bold text-xs" style={{ color: colors.heading }}>{label}</Text>
    </Pressable>
  )
}

/**
 * `large` iguala o tamanho ao do botão principal da janela (altura 52 e texto maior), para quando os dois
 * ficam um sobre o outro. `minHeight` faz o mesmo para um botão principal de outra altura (ex.: 56).
 */
export function CancelButton({
  label = 'Cancelar',
  onPress,
  large = false,
  minHeight,
}: {
  label?: string
  onPress: () => void
  large?: boolean
  minHeight?: number
}) {
  const sized = large || minHeight !== undefined
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`items-center justify-center mt-3 rounded-2xl bg-terracotta active:opacity-80 ${sized ? '' : 'py-3'}`}
      style={sized ? { minHeight: minHeight ?? 52 } : undefined}
    >
      <Text className={`font-hanken-bold text-onPrimary ${sized ? 'text-base' : 'text-sm'}`}>{label}</Text>
    </Pressable>
  )
}

/**
 * Modal backdrop + centred card. A tap on the dimmed area outside the card closes it; the card
 * itself is wrapped in a no-op Pressable so taps on its non-interactive parts don't bubble up.
 */
export function ModalSheet({
  onClose,
  maxHeight,
  children,
}: {
  onClose: () => void
  maxHeight?: `${number}%`
  children: React.ReactNode
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Fechar"
      onPress={onClose}
      className="flex-1 items-center justify-center px-6"
      style={{ backgroundColor: 'rgba(22,40,58,0.45)' }}
    >
      <SheetCard captureTouches className="w-full rounded-3xl bg-surface p-5" style={{ maxHeight }}>
        {children}
      </SheetCard>
    </Pressable>
  )
}

export function PickerModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <ModalSheet onClose={onClose}>
        <Text className="font-hanken-extrabold text-heading text-lg mb-4">{title}</Text>
        {children}
        <CancelButton onPress={onClose} />
      </ModalSheet>
    </Modal>
  )
}

export function TimeOptions({
  selected,
  labelPrefix,
  onPick,
}: {
  /** One time (single pick) or several (multi pick, e.g. medication schedule). */
  selected?: string | string[]
  labelPrefix: string
  onPick: (time: string) => void
}) {
  const colors = useColors()
  const [picking, setPicking] = useState(false)
  const chosen = Array.isArray(selected) ? selected : selected ? [selected] : []
  // The usual times, plus any time chosen with the picker or typed earlier, in clock order.
  const options = sortedTimes([...TASK_TIMES, ...chosen])
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((time) => {
        const active = chosen.includes(time)
        return (
          <Pressable
            key={time}
            accessibilityRole="button"
            accessibilityLabel={`${labelPrefix} ${time}`}
            accessibilityState={{ selected: active }}
            onPress={() => onPick(time)}
            className="px-3.5 py-2.5 rounded-xl active:opacity-70"
            style={{ backgroundColor: active ? colors.heading : colors.tint(0.07) }}
          >
            <Text className="font-hanken-bold text-sm" style={{ color: active ? colors.onPrimary : colors.heading }}>
              {time}
            </Text>
          </Pressable>
        )
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Escolher outro horário"
        onPress={() => setPicking(true)}
        className="flex-row items-center gap-1 px-3.5 py-2.5 rounded-xl active:opacity-70"
        style={{ borderWidth: 1.4, borderStyle: 'dashed', borderColor: colors.primary }}
      >
        <MaterialIcons name="schedule" size={16} color={colors.heading} />
        <Text className="font-hanken-bold text-sm" style={{ color: colors.heading }}>
          Outro horário
        </Text>
      </Pressable>
      {picking ? (
        <TimePickerModal
          onClose={() => setPicking(false)}
          onPick={(time) => {
            setPicking(false)
            // A time already in a multi pick stays: picking it again must not switch it off.
            if (!Array.isArray(selected) || !selected.includes(time)) onPick(time)
          }}
        />
      ) : null}
    </View>
  )
}

export function MemberOptions({
  members,
  onPick,
}: {
  members: FamilyMember[]
  /** Receives the member's id. */
  onPick: (memberId: string) => void
}) {
  const colors = useColors()
  if (members.length === 0) {
    return (
      <Text className="font-hanken text-muted text-[15px] leading-[22px]">
        Ninguém do círculo pode ser responsável ainda. Convide pessoas na aba Família.
      </Text>
    )
  }
  return (
    <View className="gap-2">
      {members.map((member) => (
        <Pressable
          key={member.id}
          accessibilityRole="button"
          accessibilityLabel={`Atribuir para ${member.name}`}
          onPress={() => onPick(member.id)}
          className="flex-row items-center gap-3 px-4 py-3 rounded-2xl active:opacity-70"
          style={{ backgroundColor: colors.tint(0.05) }}
        >
          <View className="w-9 h-9 rounded-full items-center justify-center" style={{ backgroundColor: colors.primary }}>
            <Text className="font-hanken-bold text-xs" style={{ color: colors.onPrimary }}>{member.initials}</Text>
          </View>
          <Text className="font-hanken-bold text-sm flex-1" style={{ color: colors.heading }}>{member.name}</Text>
          <MaterialIcons name="chevron-right" size={18} color={colors.muted} />
        </Pressable>
      ))}
    </View>
  )
}
