import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'

import { groupMedications } from '@/services/medication-groups'
import { describeSchedule, formatAmount } from '@/services/posology'
import { dayLabel } from '@/services/week'
import type { MedicationDoseDoc } from '@/services/firebase/types'
import type { WeekTaskSummary } from '@/services/week-summary'

import { DoseHistory } from './DoseHistory'
import { HealthCardsSection } from './HealthCardsSection'
import {
  LOW_STOCK_THRESHOLD,
  type HealthCard,
  type Medication,
  type MedicationDoseState,
} from './types'
import { toneStyle, useColors, type Tone } from '@/theme/theme-context'

const DOSE_META: Record<MedicationDoseState, { label: string; tone: Tone }> = {
  'tomou':      { label: 'Tomou',      tone: 'success' },
  'nao-tomou':  { label: 'Não tomou',  tone: 'danger' },
  'atrasou':    { label: 'Atrasou',    tone: 'warn' },
}

/** How many past doses the card shows. */
const HISTORY_LIMIT = 4

function SectionTitle({ children }: { children: string }) {
  return <Text accessibilityRole="header" className="font-hanken-bold text-heading text-2xl mb-4">{children}</Text>
}

function SummaryRow({ label, value, warn = false }: { label: string; value: number; warn?: boolean }) {
  const colors = useColors()
  return (
    <View className="flex-row items-center justify-between">
      <Text className="font-hanken text-onPrimary/70 text-sm flex-1 mr-3">{label}</Text>
      <Text className="font-hanken-bold text-sm" style={{ color: warn ? colors.onPrimaryWarn : colors.page }}>
        {value}
      </Text>
    </View>
  )
}

function DoseChip({ state, prefix }: { state: MedicationDoseState; prefix?: string }) {
  const colors = useColors()
  const meta = DOSE_META[state]
  const tone = toneStyle(colors, meta.tone)
  return (
    <View className="px-2.5 py-1 rounded-full" style={{ backgroundColor: tone.bg }}>
      <Text className="font-hanken-bold text-[11px]" style={{ color: tone.color }}>
        {prefix ? `${prefix} · ` : ''}{meta.label}
      </Text>
    </View>
  )
}

/** "2026-10-21" → "21/10". */
function shortDate(date: string) {
  const [, m, d] = date.split('-')
  return `${d}/${m}`
}

function stockBadge(stock: number) {
  if (stock === 0) return { label: 'Sem estoque', tone: 'danger' as Tone }
  if (stock <= LOW_STOCK_THRESHOLD) return { label: 'Estoque baixo', tone: 'danger' as Tone }
  return { label: 'Em estoque', tone: 'success' as Tone }
}

function MedicationCard({
  medication,
  nowTime,
  onRecordDose,
  onUndoDose,
  onEdit,
  loadDoseHistory,
  readOnly,
}: {
  medication: Medication
  /** Current local time, "HH:MM" — slots before it and still unregistered show as overdue. */
  nowTime: string
  onRecordDose: (time: string, taken: boolean) => void
  onUndoDose: (time: string) => void
  onEdit: () => void
  /** Every dose registered for this medication (for the history table). */
  loadDoseHistory: (medicationId: string) => Promise<MedicationDoseDoc[]>
  /** Viewer without `editar-saude`: see doses and stock, no actions. */
  readOnly: boolean
}) {
  const colors = useColors()
  const badge = stockBadge(medication.stock)
  const badgeTone = toneStyle(colors, badge.tone)
  const lowStock = medication.stock <= LOW_STOCK_THRESHOLD
  // Days the stock lasts, from the units taken per day on average (the posology).
  const daysLeft = medication.dailyUnits > 0 ? Math.floor(medication.stock / medication.dailyUnits) : null

  return (
    <View className="rounded-3xl border border-hairline bg-surface p-5 mb-4">
      <View className="flex-row items-center justify-between mb-2">
        <Text className="font-hanken-extrabold text-heading text-[17px] leading-6 flex-1 mr-3">
          {medication.name}
        </Text>
        <View className="px-2.5 py-1 rounded-full mr-2" style={{ backgroundColor: badgeTone.bg }}>
          <Text className="font-hanken-bold text-[11px]" style={{ color: badgeTone.color }}>{badge.label}</Text>
        </View>
        {readOnly ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Editar ${medication.name}`}
            onPress={onEdit}
            hitSlop={8}
            className="active:opacity-60"
          >
            <MaterialIcons name="edit" size={20} color={colors.heading} />
          </Pressable>
        )}
      </View>

      {medication.principle ? (
        <Text className="font-hanken text-muted text-[13px] mb-3">{medication.principle}</Text>
      ) : null}

      {/* Posologia: em quais dias e quantos horários */}
      <View className="flex-row items-center gap-1.5 mb-2">
        <MaterialIcons name="event-repeat" size={15} color={colors.muted} />
        <Text className="font-hanken-medium text-[13px]" style={{ color: colors.ink }}>
          {describeSchedule(medication.schedule)} · {medication.times.length}{' '}
          {medication.times.length === 1 ? 'horário' : 'horários'}
        </Text>
      </View>

      {/* Dose + via + estoque */}
      <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1 mb-2">
        <View className="flex-row items-center gap-1.5">
          <MaterialIcons name="medication" size={15} color={colors.muted} />
          <Text className="font-hanken-medium text-[13px]" style={{ color: colors.ink }}>
            {medication.dose} · {medication.via}
          </Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <MaterialIcons name="inventory-2" size={15} color={lowStock ? colors.danger : colors.muted} />
          <Text
            className="font-hanken-medium text-[13px]"
            style={{ color: lowStock ? colors.danger : colors.ink }}
          >
            {medication.stock} {medication.stockUnit}
            {daysLeft !== null ? ` · ~${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'}` : ''}
          </Text>
        </View>
      </View>

      {lowStock ? (
        <Text className="font-hanken-medium text-[12.5px] mb-2" style={{ color: colors.danger }}>
          {medication.stock === 0 ? 'Acabou — reponha o medicamento.' : 'Reponha em breve para não faltar.'}
        </Text>
      ) : null}

      {/* Doses de hoje */}
      <Text className="font-hanken-bold text-heading text-[13px] mt-2 mb-2">Hoje</Text>
      <View className="gap-2 mb-4">
        {medication.slots.length === 0 ? (
          <Text className="font-hanken text-muted text-[14px] leading-5">
            Hoje não é dia deste medicamento.
            {medication.nextDue ? ` Próxima dose: ${dayLabel(medication.nextDue)}.` : ' O tratamento terminou.'}
          </Text>
        ) : null}
        {medication.slots.map(({ time, amount }) => {
          const logged = medication.today.find((d) => d.time === time)
          const overdue = !logged && time < nowTime
          return (
            <View
              key={time}
              className="flex-row items-center gap-2 px-3 py-2 rounded-2xl"
              style={{ backgroundColor: colors.tint(0.04) }}
            >
              <MaterialIcons name="schedule" size={16} color={overdue ? colors.terracottaDark : colors.muted} />
              <Text
                className="font-hanken-bold text-sm flex-1"
                style={{ color: overdue ? colors.terracottaDark : colors.ink }}
              >
                {time} · {formatAmount(amount)} {medication.stockUnit}{overdue ? ' · pendente' : ''}
              </Text>
              {logged && readOnly ? (
                <DoseChip state={logged.state} />
              ) : readOnly ? (
                <Text className="font-hanken text-muted text-xs">Sem registro</Text>
              ) : logged ? (
                <>
                  <DoseChip state={logged.state} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Desfazer registro das ${time}`}
                    onPress={() => onUndoDose(time)}
                    hitSlop={8}
                    className="px-2 py-2 active:opacity-60"
                  >
                    <Text className="font-hanken-bold text-xs text-muted">Desfazer</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Pular dose das ${time}`}
                    onPress={() => onRecordDose(time, false)}
                    className="min-h-[40px] px-3 rounded-xl items-center justify-center active:opacity-70"
                    style={{ backgroundColor: colors.tint(0.06), borderWidth: 1.4, borderColor: colors.hairline }}
                  >
                    <Text className="font-hanken-bold text-xs" style={{ color: colors.heading }}>Pular</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Registrar dose das ${time} como tomada`}
                    onPress={() => onRecordDose(time, true)}
                    className="min-h-[40px] px-3.5 rounded-xl flex-row items-center justify-center gap-1 bg-primary active:opacity-90"
                  >
                    <MaterialIcons name="check" size={15} color={colors.onPrimary} />
                    <Text className="font-hanken-bold text-xs text-onPrimary">Tomei</Text>
                  </Pressable>
                </>
              )}
            </View>
          )
        })}
      </View>

      {/* Últimas 10 doses */}
      <DoseHistory medication={medication} load={loadDoseHistory} />

      {/* Histórico de tomadas */}
      {medication.history.length ? (
        <View className="flex-row flex-wrap gap-2">
          {medication.history.slice(0, HISTORY_LIMIT).map((dose) => (
            <DoseChip
              key={`${dose.date}_${dose.time}`}
              state={dose.state}
              prefix={`${shortDate(dose.date)} ${dose.time}`}
            />
          ))}
        </View>
      ) : null}
    </View>
  )
}

export function HealthView({
  medications,
  medsAdherence,
  medicationsLoading = false,
  medicationsError,
  healthCards,
  healthCardsLoading = false,
  healthCardsError,
  onAddHealthCard,
  onEditHealthCard,
  weekSummary,
  onRecordDose,
  onUndoDose,
  onAddMedication,
  onEditMedication,
  loadDoseHistory,
  readOnly = false,
  documentsSlot,
  healthHidden = false,
}: {
  medications: Medication[]
  /** % of expected doses taken in the last 7 days; null when none was expected yet. */
  medsAdherence: number | null
  medicationsLoading?: boolean
  medicationsError?: string
  healthCards: HealthCard[]
  healthCardsLoading?: boolean
  healthCardsError?: string
  onAddHealthCard: () => void
  onEditHealthCard: (card: HealthCard) => void
  /** Counts of the week's tasks, from the routine. */
  weekSummary: WeekTaskSummary
  onRecordDose: (medicationId: string, time: string, taken: boolean) => void
  onUndoDose: (medicationId: string, time: string) => void
  onAddMedication: () => void
  onEditMedication: (medication: Medication) => void
  loadDoseHistory: (medicationId: string) => Promise<MedicationDoseDoc[]>
  /** Viewer without `editar-saude`. */
  readOnly?: boolean
  /** O prontuário (documentos), quando o membro pode vê-lo. */
  documentsSlot?: ReactNode
  /** Só o prontuário: o membro tem `ver-documentos` mas não `ver-saude`. */
  healthHidden?: boolean
}) {
  const colors = useColors()
  const now = new Date()
  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

  if (healthHidden) {
    return (
      <View>
        <SectionTitle>Prontuário</SectionTitle>
        {documentsSlot}
      </View>
    )
  }

  return (
    <View>
      {/* Relatório semanal */}
      <View className="rounded-3xl bg-primary p-5 mb-6">
        <View className="flex-row items-center gap-2 mb-4">
          <MaterialIcons name="insights" size={18} color={colors.page} />
          <Text className="font-hanken-bold text-onPrimary text-base">Resumo da semana</Text>
        </View>
        <View className="gap-2.5">
          <View className="flex-row items-center justify-between">
            <Text className="font-hanken text-onPrimary/70 text-sm">Medicações tomadas</Text>
            <Text className="font-hanken-bold text-onPrimary text-sm">
              {medsAdherence === null ? '—' : `${medsAdherence}%`}
            </Text>
          </View>
        </View>

        <View className="h-px my-3.5" style={{ backgroundColor: colors.alpha(colors.onPrimary, 0.15) }} />

        <Text className="font-hanken-bold text-onPrimary text-sm mb-2.5">Tarefas da semana</Text>
        <View className="gap-2.5">
          <SummaryRow label="Programadas" value={weekSummary.scheduled} />
          <SummaryRow label="Concluídas" value={weekSummary.done} />
          <SummaryRow label="Faltam" value={weekSummary.remaining} />
          {weekSummary.awaiting > 0 ? (
            <SummaryRow label="Aguardando confirmação" value={weekSummary.awaiting} />
          ) : null}
          <SummaryRow label="Perdidas (passaram sem conclusão)" value={weekSummary.missed} warn={weekSummary.missed > 0} />
        </View>
      </View>

      {/* Cartões do plano de saúde */}
      <SectionTitle>Cartões do plano de saúde</SectionTitle>
      <View className="mb-6">
        <HealthCardsSection
          cards={healthCards}
          loading={healthCardsLoading}
          error={healthCardsError}
          onAdd={onAddHealthCard}
          onEdit={onEditHealthCard}
          readOnly={readOnly}
        />
      </View>

      {/* Medicamentos */}
      <SectionTitle>Medicamentos</SectionTitle>
      {readOnly ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Adicionar medicamento"
          onPress={onAddMedication}
          className="min-h-[56px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mb-4 active:opacity-90"
        >
          <MaterialIcons name="add" size={20} color={colors.onPrimary} />
          <Text className="font-hanken-bold text-base text-onPrimary">Adicionar medicamento</Text>
        </Pressable>
      )}

      {medicationsError ? (
        <Text className="font-hanken-medium text-terracottaDark text-[13px] mb-3">{medicationsError}</Text>
      ) : null}

      {medicationsLoading && medications.length === 0 ? (
        <Text className="font-hanken text-muted text-sm px-1 py-4">Carregando medicamentos…</Text>
      ) : medications.length === 0 ? (
        <View className="flex-row items-center gap-3.5 p-3.5 rounded-2xl border border-hairline bg-surface">
          <View className="w-[46px] h-[46px] rounded-2xl items-center justify-center bg-primary/10">
            <MaterialIcons name="medication" size={22} color={colors.heading} />
          </View>
          <Text className="font-hanken text-muted text-[13px] flex-1">
            {readOnly
              ? 'Nenhum medicamento cadastrado.'
              : 'Nenhum medicamento cadastrado. Adicione para registrar as doses e acompanhar o estoque.'}
          </Text>
        </View>
      ) : (
        // The order the client asked for: what is to be taken today, then what is running out, then the rest.
        (() => {
          const groups = groupMedications(medications, LOW_STOCK_THRESHOLD)
          const sections = [
            { key: 'today', title: 'Para hoje', list: groups.today },
            { key: 'low', title: 'Estoque baixo', list: groups.lowStock },
            { key: 'others', title: 'Demais medicamentos', list: groups.others },
          ].filter((section) => section.list.length > 0)
          return sections.map((section) => (
            <View key={section.key}>
              <Text accessibilityRole="header" className="font-hanken-bold text-heading text-lg mb-3 mt-1">
                {section.title}
              </Text>
              {section.list.map((medication) => (
                <MedicationCard
                  key={medication.id}
                  medication={medication}
                  nowTime={nowTime}
                  onRecordDose={(time, taken) => onRecordDose(medication.id, time, taken)}
                  onUndoDose={(time) => onUndoDose(medication.id, time)}
                  onEdit={() => onEditMedication(medication)}
                  loadDoseHistory={loadDoseHistory}
                  readOnly={readOnly}
                />
              ))}
            </View>
          ))
        })()
      )}

      {documentsSlot ? (
        <View className="mt-4">
          <SectionTitle>Prontuário</SectionTitle>
          {documentsSlot}
        </View>
      ) : null}
    </View>
  )
}
