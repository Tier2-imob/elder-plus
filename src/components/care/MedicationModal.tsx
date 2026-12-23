import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { SheetCard } from '@/components/sheet-motion'
import { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import { sortedTimes } from '@/services/time-input'

import { CancelButton, Chip, FieldError, FieldLabel } from './TaskPickers'
import { TimePickerModal } from './TimePickerModal'
import {
  dosesPerWeek,
  describeSchedule,
  formatAmount,
  unitsPerDay,
  WEEKDAY_SHORT,
  type Schedule,
  type Weekday,
} from '@/services/posology'
import { useToday } from '@/hooks/useToday'

import { MEDICATION_VIAS, type Medication, type MedicationInput } from './types'
import { limitMessageOf } from '@/services/circle-limits'
import { Modal, useColors } from '@/theme/theme-context'

const STOCK_UNITS = ['comprimidos', 'cápsulas', 'ml', 'gotas', 'doses']

const INPUT_CLASS =
  'min-h-[52px] rounded-2xl border-[1.6px] bg-field px-4 font-hanken-medium text-[15px] text-ink'

/**
 * Create/edit medication form. Pass `medication` to edit (the form starts filled and offers
 * "Excluir"); omit it to create. Mount it only while open so every opening starts clean.
 */
export function MedicationModal({
  medication,
  onClose,
  onSubmit,
  onDelete,
}: {
  medication?: Medication
  onClose: () => void
  onSubmit: (input: MedicationInput) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const colors = useColors()
  const editing = medication !== undefined
  const [timePickerOpen, setTimePickerOpen] = useState(false)
  const [name, setName] = useState(medication?.name ?? '')
  const [principle, setPrinciple] = useState(medication?.principle ?? '')
  const [dose, setDose] = useState(medication?.dose ?? '1 comprimido')
  const [via, setVia] = useState(medication?.via ?? 'oral')
  const [times, setTimes] = useState<string[]>(medication?.times ?? [])
  // Posology: how much at each time, and on which days (and until when) the medication is taken.
  const todayKey = useToday()
  const [amounts, setAmounts] = useState<Record<string, number>>(medication?.amounts ?? {})
  const [freq, setFreq] = useState<Schedule['freq']>(medication?.schedule.freq ?? 'daily')
  const [days, setDays] = useState<Weekday[]>(
    medication?.schedule.days ?? [((new Date().getDay() + 6) % 7) as Weekday]
  )
  const [everyDays, setEveryDays] = useState(medication?.schedule.everyDays ?? 2)
  const [endDate, setEndDate] = useState<string | null>(medication?.schedule.endDate ?? null)
  const startDate = medication?.schedule.startDate ?? todayKey
  const [stock, setStock] = useState(medication ? String(medication.stock) : '')
  const [stockUnit, setStockUnit] = useState(medication?.stockUnit ?? 'comprimidos')
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [submitError, setSubmitError] = useState<string | undefined>(undefined)

  const stockValue = Number(stock)
  const nameError = name.trim().length >= 2 ? undefined : 'Digite o nome, com pelo menos 2 letras.'
  const doseError = dose.trim() ? undefined : 'Informe a dose (ex: 1 comprimido).'
  const timesError = times.length ? undefined : 'Escolha pelo menos um horário.'
  const stockError =
    stock.trim() !== '' && Number.isInteger(stockValue) && stockValue >= 0
      ? undefined
      : 'Informe a quantidade em estoque (número inteiro).'

  const amountOf = (time: string) => amounts[time] ?? 1
  function changeAmount(time: string, delta: number) {
    setAmounts((prev) => ({ ...prev, [time]: Math.min(20, Math.max(0.5, (prev[time] ?? 1) + delta)) }))
  }
  function toggleDay(day: Weekday) {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()) as Weekday[])
  }
  // Treatment length, from the first day (inclusive): continuous, or N days.
  const addDaysKey = (key: string, n: number) => {
    const [y, m, d] = key.split('-').map(Number)
    const date = new Date(y, m - 1, d + n)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }
  const durationPresets = [7, 14, 30, 60]
  const activePreset = endDate ? durationPresets.find((n) => addDaysKey(startDate, n - 1) === endDate) : null

  const schedule: Schedule = {
    freq,
    ...(freq === 'days' ? { days } : {}),
    ...(freq === 'interval' ? { everyDays } : {}),
    startDate,
    endDate,
  }
  const scheduleError = freq === 'days' && days.length === 0 ? 'Escolha pelo menos um dia da semana.' : undefined
  const previewMed = { times, amounts, schedule }

  function addTime(time: string) {
    // Em ordem de relógio, para o card e o resumo de adesão listarem os horários cronologicamente.
    setTimes((prev) => sortedTimes([...prev, time]))
  }

  function removeTime(time: string) {
    setTimes((prev) => prev.filter((t) => t !== time))
  }

  async function handleSubmit() {
    if (submitting) return
    setAttempted(true)
    if (nameError || doseError || timesError || stockError || scheduleError) return

    setSubmitting(true)
    setSubmitError(undefined)
    try {
      await onSubmit({
        name: name.trim(),
        principle: principle.trim(),
        dose: dose.trim(),
        via,
        times,
        amounts: Object.fromEntries(times.map((t) => [t, amountOf(t)])),
        schedule,
        stock: stockValue,
        stockUnit,
      })
      onClose()
    } catch (e) {
      console.warn('saveMedication failed', e)
      setSubmitError(limitMessageOf(e) ?? 'Não foi possível salvar o medicamento. Verifique sua conexão e tente novamente.')
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!onDelete || submitting) return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    setSubmitting(true)
    setSubmitError(undefined)
    try {
      await onDelete()
      onClose()
    } catch (e) {
      console.warn('deleteMedication failed', e)
      setSubmitError('Não foi possível excluir o medicamento. Verifique sua conexão e tente novamente.')
      setSubmitting(false)
    }
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: 'rgba(22,40,58,0.45)' }}
      >
        <SheetCard className="w-full rounded-3xl bg-surface p-5" style={{ maxHeight: '90%' }}>
          <Text className="font-hanken-extrabold text-heading text-lg mb-1">
            {editing ? 'Editar medicamento' : 'Novo medicamento'}
          </Text>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <FieldLabel>Nome</FieldLabel>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Ex: Losartana 50mg"
              placeholderTextColor={colors.placeholder}
              autoFocus={!editing}
              accessibilityLabel="Nome do medicamento"
              accessibilityHint={attempted ? nameError : undefined}
              className={`${INPUT_CLASS} ${attempted && nameError ? 'border-terracotta' : 'border-hairline'}`}
            />
            <FieldError message={attempted ? nameError : undefined} />

            <FieldLabel optional>Princípio ativo</FieldLabel>
            <TextInput
              value={principle}
              onChangeText={setPrinciple}
              placeholder="Ex: Losartana potássica"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Princípio ativo (opcional)"
              className={`${INPUT_CLASS} border-hairline`}
            />

            <FieldLabel>Dose</FieldLabel>
            <TextInput
              value={dose}
              onChangeText={setDose}
              placeholder="Ex: 1 comprimido"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Dose"
              accessibilityHint={attempted ? doseError : undefined}
              className={`${INPUT_CLASS} ${attempted && doseError ? 'border-terracotta' : 'border-hairline'}`}
            />
            <FieldError message={attempted ? doseError : undefined} />

            <FieldLabel>Via</FieldLabel>
            <View className="flex-row flex-wrap gap-2">
              {MEDICATION_VIAS.map((option) => (
                <Chip key={option} label={option} active={via === option} onPress={() => setVia(option)} />
              ))}
            </View>

            <FieldLabel>Horários</FieldLabel>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={times.length > 0 ? 'Adicionar outro horário' : 'Escolher um horário do medicamento'}
              accessibilityHint={attempted ? timesError : undefined}
              onPress={() => setTimePickerOpen(true)}
              className="min-h-[56px] flex-row items-center gap-3 rounded-2xl bg-primary px-4 active:opacity-90"
              style={attempted && timesError ? { borderWidth: 2.5, borderColor: colors.terracotta } : undefined}
            >
              <MaterialIcons name="schedule" size={24} color={colors.onPrimary} />
              <Text className="flex-1 font-hanken-bold text-[17px] text-onPrimary">
                {times.length > 0 ? 'Adicionar outro horário' : 'Toque para escolher o horário'}
              </Text>
              <MaterialIcons name="chevron-right" size={24} color={colors.onPrimary} />
            </Pressable>
            <FieldError message={attempted ? timesError : undefined} />

            {times.length > 0 ? (
              <>
                <FieldLabel>Quantidade em cada horário</FieldLabel>
                {times.map((time) => (
                  <View key={time} className="flex-row items-center gap-3 mb-2">
                    <Text className="w-16 font-hanken-bold text-heading text-base">{time}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Diminuir a quantidade das ${time}`}
                      onPress={() => changeAmount(time, -0.5)}
                      className="w-11 h-11 rounded-full items-center justify-center bg-primary/10 active:opacity-70"
                    >
                      <MaterialIcons name="remove" size={22} color={colors.heading} />
                    </Pressable>
                    <Text className="min-w-[48px] text-center font-hanken-extrabold text-heading text-lg">
                      {formatAmount(amountOf(time))}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Aumentar a quantidade das ${time}`}
                      onPress={() => changeAmount(time, 0.5)}
                      className="w-11 h-11 rounded-full items-center justify-center bg-primary/10 active:opacity-70"
                    >
                      <MaterialIcons name="add" size={22} color={colors.heading} />
                    </Pressable>
                    <Text className="flex-1 font-hanken text-muted text-[14px]" numberOfLines={1}>
                      {stockUnit}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remover o horário ${time}`}
                      onPress={() => removeTime(time)}
                      className="w-11 h-11 rounded-full items-center justify-center active:opacity-60"
                    >
                      <MaterialIcons name="close" size={22} color={colors.muted} />
                    </Pressable>
                  </View>
                ))}
              </>
            ) : null}

            <FieldLabel>Frequência</FieldLabel>
            <View className="flex-row flex-wrap gap-2">
              <Chip label="Todo dia" active={freq === 'daily'} onPress={() => setFreq('daily')} />
              <Chip label="Dias da semana" active={freq === 'days'} onPress={() => setFreq('days')} />
              <Chip label="A cada N dias" active={freq === 'interval'} onPress={() => setFreq('interval')} />
            </View>
            {freq === 'days' ? (
              <View className="flex-row flex-wrap gap-2 mt-3">
                {WEEKDAY_SHORT.map((label, i) => (
                  <Chip key={label} label={label} active={days.includes(i as Weekday)} onPress={() => toggleDay(i as Weekday)} />
                ))}
              </View>
            ) : null}
            {freq === 'interval' ? (
              <View className="flex-row flex-wrap gap-2 mt-3">
                {[2, 3, 4, 5, 7, 14].map((n) => (
                  <Chip key={n} label={`${n} dias`} active={everyDays === n} onPress={() => setEveryDays(n)} />
                ))}
              </View>
            ) : null}
            <FieldError message={attempted ? scheduleError : undefined} />

            <FieldLabel>Duração do tratamento</FieldLabel>
            <View className="flex-row flex-wrap gap-2">
              <Chip label="Contínuo" active={endDate === null} onPress={() => setEndDate(null)} />
              {durationPresets.map((n) => (
                <Chip
                  key={n}
                  label={`${n} dias`}
                  active={activePreset === n}
                  onPress={() => setEndDate(addDaysKey(startDate, n - 1))}
                />
              ))}
              {endDate && !activePreset ? (
                <Chip label={`Até ${endDate.slice(8)}/${endDate.slice(5, 7)}`} active onPress={() => {}} />
              ) : null}
            </View>

            {times.length > 0 && !scheduleError ? (
              <Text className="font-hanken-medium text-heading text-[14px] leading-5 mt-3">
                {describeSchedule(schedule)} · {dosesPerWeek(previewMed)} doses por semana · cerca de{' '}
                {formatAmount(Math.round(unitsPerDay(previewMed) * 10) / 10)} {stockUnit} por dia
              </Text>
            ) : null}

            <FieldLabel>Estoque</FieldLabel>
            <TextInput
              value={stock}
              onChangeText={(text) => setStock(text.replace(/[^0-9]/g, ''))}
              placeholder="Ex: 30"
              placeholderTextColor={colors.placeholder}
              keyboardType="number-pad"
              accessibilityLabel="Quantidade em estoque"
              accessibilityHint={attempted ? stockError : undefined}
              className={`${INPUT_CLASS} ${attempted && stockError ? 'border-terracotta' : 'border-hairline'}`}
            />
            <FieldError message={attempted ? stockError : undefined} />
            <View className="flex-row flex-wrap gap-2 mt-3">
              {STOCK_UNITS.map((unit) => (
                <Chip key={unit} label={unit} active={stockUnit === unit} onPress={() => setStockUnit(unit)} />
              ))}
            </View>
          </ScrollView>

          {submitError ? (
            <Text className="font-hanken-medium text-terracottaDark text-[13px] text-center mt-4">{submitError}</Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={editing ? 'Salvar alterações' : 'Adicionar medicamento'}
            disabled={submitting}
            onPress={handleSubmit}
            className="min-h-[52px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mt-4 active:opacity-90"
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <MaterialIcons name={editing ? 'check' : 'add'} size={19} color={colors.onPrimary} />
            )}
            <Text className="font-hanken-bold text-base text-onPrimary">
              {editing ? 'Salvar alterações' : 'Adicionar medicamento'}
            </Text>
          </Pressable>

          {editing && onDelete ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmDelete ? 'Confirmar exclusão' : 'Excluir medicamento'}
              disabled={submitting}
              onPress={handleDelete}
              className="items-center py-3 mt-3 rounded-2xl active:opacity-70"
              style={{ backgroundColor: colors.dangerTint(0.08) }}
            >
              <Text className="font-hanken-bold text-sm" style={{ color: colors.danger }}>
                {confirmDelete ? 'Toque de novo para confirmar a exclusão' : 'Excluir medicamento'}
              </Text>
            </Pressable>
          ) : null}

          <CancelButton large onPress={onClose} />
        </SheetCard>
        {timePickerOpen ? (
          <TimePickerModal
            onClose={() => setTimePickerOpen(false)}
            onPick={(picked) => {
              addTime(picked)
              setTimePickerOpen(false)
            }}
          />
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  )
}
