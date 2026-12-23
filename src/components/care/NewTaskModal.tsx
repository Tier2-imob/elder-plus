import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { SheetCard } from '@/components/sheet-motion'
import { useRef, useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import { limitMessageOf } from '@/services/circle-limits'
import { useToday } from '@/hooks/useToday'
import { sameName } from '@/services/task-categories'
import {
  REPEAT_WEEKS,
  WEEKDAY_SHORT,
  isValidRecurrence,
  occurrenceDays,
  weekdayIndexOf,
  type Recurrence,
  type WeekdayIndex,
} from '@/services/recurrence'
import { parseTimeInput } from '@/services/time-input'

import { TimePickerModal } from './TimePickerModal'
import { useTaskCategories } from '@/state/task-categories-context'
import { dayLabel } from '@/services/week'

import { CategoryModal } from './CategoryModal'
import { DatePicker } from './DatePicker'
import { CancelButton, Chip, FieldError, FieldLabel } from './TaskPickers'
import {
  TASK_CATEGORIES,
  type CustomCategory,
  type FamilyMember,
  type NewTaskInput,
  type TaskCategory,
} from './types'
import { AnimatedSwitch } from '@/components/AnimatedSwitch'
import { Modal, useColors } from '@/theme/theme-context'

type Selection = { kind: 'builtin'; key: TaskCategory } | { kind: 'custom'; custom: CustomCategory }

/**
 * "Nova tarefa" form. Mount it only while open (the parent renders it conditionally) so every
 * opening starts with a clean form.
 *
 * Next to the built-in categories it offers the user's own (made in "Nova categoria" here, or edited
 * and deleted in Minha conta). "Nova categoria" opens a small modal; tapping outside it closes it.
 */
export function NewTaskModal({
  members,
  onClose,
  onSubmit,
}: {
  members: FamilyMember[]
  onClose: () => void
  onSubmit: (input: NewTaskInput) => Promise<void>
}) {
  const colors = useColors()
  const todayKey = useToday()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [selection, setSelection] = useState<Selection>({ kind: 'builtin', key: 'outro' })
  const { categories, create: createCategory } = useTaskCategories()
  const [categoryModalOpen, setCategoryModalOpen] = useState(false)
  // Starts on today; null until the user picks another day.
  const [pickedDay, setPickedDay] = useState<string | null>(null)
  const dayKey = pickedDay ?? todayKey
  const [timeText, setTimeText] = useState('')
  // Repeating: how often, on which weekdays (for "Dias da semana") and for how many weeks.
  const [repeat, setRepeat] = useState<'none' | 'daily' | 'weekly' | 'days'>('none')
  const [repeatDays, setRepeatDays] = useState<WeekdayIndex[]>(() => [weekdayIndexOf(todayKey)])
  const [repeatWeeks, setRepeatWeeks] = useState(4)
  const [assignee, setAssignee] = useState<string | undefined>(undefined)
  const [requireProof, setRequireProof] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | undefined>(undefined)

  // The time field sits low in the form: when it is focused the keyboard would cover it, so the form
  // scrolls it into view (and the modal makes room for the keyboard, see the KeyboardAvoidingView).
  const scroll = useRef<ScrollView>(null)
  const [timePickerOpen, setTimePickerOpen] = useState(false)

  // The user's own categories, offered next to the built-in ones.
  const customs: CustomCategory[] = categories.map((c) => ({ label: c.label, color: c.color }))

  // A exigência só faz sentido para um responsável que NÃO pode concluir a tarefa sozinho: ele é quem avisa
  // que fez, e o aviso passa a exigir o comprovante. Quem pode concluir não é afetado.
  const assigneeMember = members.find((m) => m.id === assignee)
  const proofApplies = !!assigneeMember && !assigneeMember.permissions.includes('concluir-tarefas')

  const titleError = title.trim().length >= 2 ? undefined : 'Digite um título, com pelo menos 2 letras.'
  const time = parseTimeInput(timeText)
  const timeError = time ? undefined : 'Informe o horário no formato HH:MM, por exemplo 09:30.'

  const recurrence: Recurrence =
    repeat === 'none'
      ? { freq: 'none' }
      : repeat === 'days'
        ? { freq: 'days', days: repeatDays, weeks: repeatWeeks }
        : { freq: repeat, weeks: repeatWeeks }
  const repeatError = isValidRecurrence(recurrence) ? undefined : 'Escolha pelo menos um dia da semana.'
  const occurrences = repeatError ? [] : occurrenceDays(dayKey, recurrence)
  const shortDate = (key: string) => `${key.slice(8)}/${key.slice(5, 7)}`

  function toggleRepeatDay(index: WeekdayIndex) {
    setRepeatDays((prev) => (prev.includes(index) ? prev.filter((d) => d !== index) : [...prev, index].sort()) as WeekdayIndex[])
  }

  // Made in the category modal: saved to the account and selected for this task.
  async function handleCreateCategory(fields: { label: string; color: string }) {
    const created = await createCategory(fields)
    setSelection({ kind: 'custom', custom: { label: created.label, color: created.color } })
  }

  async function handleSubmit() {
    if (submitting) return
    setAttempted(true)
    if (titleError || timeError || !time || repeatError) return

    const trimmedDescription = description.trim()

    setSubmitting(true)
    setSubmitError(undefined)
    try {
      await onSubmit({
        title: title.trim(),
        description: trimmedDescription || undefined,
        category: selection.kind === 'builtin' ? selection.key : 'outro',
        customCategory: selection.kind === 'custom' ? selection.custom : undefined,
        dayKey,
        day: dayLabel(dayKey),
        time,
        recurrence: repeat === 'none' ? undefined : recurrence,
        assigneeId: assignee,
        requireProof: proofApplies && requireProof ? true : undefined,
      })
      onClose()
    } catch (e) {
      console.warn('createTask failed', e)
      setSubmitError(limitMessageOf(e) ?? 'Não foi possível criar a tarefa. Verifique sua conexão e tente novamente.')
      setSubmitting(false)
    }
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        // 'padding' on both platforms: on Android the window no longer resizes for the keyboard here.
        behavior="padding"
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: 'rgba(22,40,58,0.45)' }}
      >
        <SheetCard className="w-full rounded-3xl bg-surface p-5" style={{ maxHeight: '90%' }}>
          <Text className="font-hanken-extrabold text-heading text-lg mb-1">Nova tarefa</Text>

          <ScrollView ref={scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <FieldLabel>Título</FieldLabel>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Ex: Consulta com a geriatra"
              placeholderTextColor={colors.placeholder}
              autoFocus
              returnKeyType="next"
              accessibilityLabel="Título"
              accessibilityHint={attempted ? titleError : undefined}
              className={`min-h-[52px] rounded-2xl border-[1.6px] ${attempted && titleError ? 'border-terracotta' : 'border-hairline'} bg-field px-4 font-hanken-medium text-[15px] text-ink`}
            />
            <FieldError message={attempted ? titleError : undefined} />

            <FieldLabel optional>Descrição</FieldLabel>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Detalhes, endereço, o que levar…"
              placeholderTextColor={colors.placeholder}
              multiline
              textAlignVertical="top"
              accessibilityLabel="Descrição (opcional)"
              className="min-h-[88px] rounded-2xl border-[1.6px] border-hairline bg-field px-4 py-3 font-hanken text-[15px] text-ink"
            />

            <FieldLabel>Categoria</FieldLabel>
            <View className="flex-row flex-wrap gap-2">
              {(Object.keys(TASK_CATEGORIES) as TaskCategory[]).map((key) => (
                <Chip
                  key={key}
                  label={TASK_CATEGORIES[key].label}
                  color={TASK_CATEGORIES[key].color}
                  active={selection.kind === 'builtin' && selection.key === key}
                  onPress={() => setSelection({ kind: 'builtin', key })}
                />
              ))}
              {customs.map((custom) => (
                <Chip
                  key={custom.label}
                  label={custom.label}
                  color={custom.color}
                  active={selection.kind === 'custom' && sameName(selection.custom.label) === sameName(custom.label)}
                  onPress={() => setSelection({ kind: 'custom', custom })}
                />
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Criar nova categoria"
                onPress={() => setCategoryModalOpen(true)}
                className="flex-row items-center gap-1 px-3 py-2 rounded-full active:opacity-70"
                style={{ borderWidth: 1.4, borderStyle: 'dashed', borderColor: colors.primary }}
              >
                <MaterialIcons name="add" size={14} color={colors.heading} />
                <Text className="font-hanken-bold text-xs" style={{ color: colors.heading }}>Nova categoria</Text>
              </Pressable>
            </View>

            <FieldLabel>Dia</FieldLabel>
            <Text className="font-hanken-bold text-heading text-[15px] mb-2">{dayLabel(dayKey)}</Text>
            <DatePicker today={todayKey} selected={dayKey} onSelect={setPickedDay} />

            <FieldLabel>Horário</FieldLabel>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={time ? `Horário da tarefa: ${time}. Toque para mudar` : 'Escolher o horário da tarefa'}
              accessibilityHint={attempted ? timeError : undefined}
              onPress={() => setTimePickerOpen(true)}
              className="min-h-[56px] flex-row items-center gap-3 rounded-2xl bg-primary px-4 active:opacity-90"
              style={attempted && timeError ? { borderWidth: 2.5, borderColor: colors.terracotta } : undefined}
            >
              <MaterialIcons name="schedule" size={24} color={colors.onPrimary} />
              <Text className="flex-1 font-hanken-bold text-[17px] text-onPrimary">
                {time ?? 'Toque para escolher o horário'}
              </Text>
              <MaterialIcons name="chevron-right" size={24} color={colors.onPrimary} />
            </Pressable>
            <FieldError message={attempted ? timeError : undefined} />

            <FieldLabel>Repetir</FieldLabel>
            <View className="flex-row flex-wrap gap-2">
              {(
                [
                  ['none', 'Não repete'],
                  ['daily', 'Todo dia'],
                  ['weekly', 'Toda semana'],
                  ['days', 'Dias da semana'],
                ] as const
              ).map(([key, label]) => (
                <Chip key={key} label={label} active={repeat === key} onPress={() => setRepeat(key)} />
              ))}
            </View>

            {repeat === 'days' ? (
              <>
                <FieldLabel>Em quais dias</FieldLabel>
                <View className="flex-row flex-wrap gap-2">
                  {WEEKDAY_SHORT.map((label, i) => (
                    <Chip
                      key={label}
                      label={label}
                      active={repeatDays.includes(i as WeekdayIndex)}
                      onPress={() => toggleRepeatDay(i as WeekdayIndex)}
                    />
                  ))}
                </View>
                <FieldError message={repeatError} />
              </>
            ) : null}

            {repeat !== 'none' ? (
              <>
                <FieldLabel>Repetir por</FieldLabel>
                <View className="flex-row flex-wrap gap-2">
                  {REPEAT_WEEKS.map((weeks) => (
                    <Chip
                      key={weeks}
                      label={`${weeks} semanas`}
                      active={repeatWeeks === weeks}
                      onPress={() => setRepeatWeeks(weeks)}
                    />
                  ))}
                </View>
                {occurrences.length > 0 ? (
                  <Text className="font-hanken-medium text-heading text-[14px] leading-5 mt-3">
                    {occurrences.length === 1
                      ? `Vai criar 1 tarefa, em ${shortDate(occurrences[0])}.`
                      : `Vai criar ${occurrences.length} tarefas, de ${shortDate(occurrences[0])} a ${shortDate(occurrences[occurrences.length - 1])}.`}
                  </Text>
                ) : null}
              </>
            ) : null}

            <FieldLabel optional>Responsável</FieldLabel>
            <View className="flex-row flex-wrap gap-2">
              <Chip label="Ninguém" active={!assignee} onPress={() => setAssignee(undefined)} />
              {members.map((member) => (
                <Chip
                  key={member.id}
                  label={member.name}
                  active={assignee === member.id}
                  onPress={() => setAssignee(member.id)}
                />
              ))}
            </View>

            {proofApplies ? (
              <Pressable
                accessibilityRole="switch"
                accessibilityLabel="Exigir comprovante de conclusão"
                accessibilityState={{ checked: requireProof }}
                onPress={() => setRequireProof((v) => !v)}
                className="flex-row items-center gap-3 mt-4 rounded-2xl bg-field px-4 py-3 active:opacity-80"
              >
                <MaterialIcons name="attach-file" size={22} color={colors.heading} />
                <View className="flex-1">
                  <Text className="font-hanken-bold text-ink text-[15px]">Exigir comprovante</Text>
                  <Text className="font-hanken text-muted text-[13px] leading-[18px]">
                    {assigneeMember?.name} não conclui tarefas sozinho(a). Para avisar que fez, vai precisar anexar uma foto ou PDF.
                  </Text>
                </View>
                <AnimatedSwitch value={requireProof} onValueChange={setRequireProof} decorative />
              </Pressable>
            ) : null}
          </ScrollView>

          {submitError ? (
            <Text className="font-hanken-medium text-terracottaDark text-[13px] text-center mt-4">{submitError}</Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Criar tarefa"
            disabled={submitting}
            onPress={handleSubmit}
            className="min-h-[52px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mt-4 active:opacity-90"
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <MaterialIcons name="add" size={19} color={colors.onPrimary} />
            )}
            <Text className="font-hanken-bold text-base text-onPrimary">Criar tarefa</Text>
          </Pressable>
          <CancelButton large onPress={onClose} />
        </SheetCard>

        {timePickerOpen ? (
          <TimePickerModal
            initial={time}
            onClose={() => setTimePickerOpen(false)}
            onPick={(picked) => {
              setTimeText(picked)
              setTimePickerOpen(false)
            }}
          />
        ) : null}
        {categoryModalOpen ? (
          <CategoryModal
            existing={categories}
            onClose={() => setCategoryModalOpen(false)}
            onSubmit={handleCreateCategory}
          />
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  )
}
