import { useEffect, useState, type ReactNode } from 'react'
import { consumeCareRequest, useCareRequest } from '@/state/care-request'
import { CircleSwitcher } from '@/components/care/CircleSwitcher'
import { ScreenHeader } from '@/components/ScreenHeader'
import {
  FamilyView,
  type FamilyLifecycle,
  type FamilyManagement,
  type FamilyPersonInfo,
  type FamilySelf,
} from '@/components/care/FamilyView'
import { InactiveBanner } from '@/components/care/InactiveBanner'
import { HealthView } from '@/components/care/HealthView'
import { HealthCardModal } from '@/components/care/HealthCardModal'
import { MedicationModal } from '@/components/care/MedicationModal'
import { NewTaskModal } from '@/components/care/NewTaskModal'
import { RoutineView } from '@/components/care/RoutineView'
import type { MedicationDoseDoc } from '@/services/firebase/types'
import type { WeekTaskSummary } from '@/services/week-summary'
import type {
  FamilyMember,
  HealthCard,
  HealthCardInput,
  Medication,
  MedicationInput,
  NewTaskInput,
  Task,
  TaskCategory,
} from '@/components/care/types'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useColors } from '@/theme/theme-context'

type CareTab = 'rotina' | 'saude' | 'familia'

const TABS: { key: CareTab; label: string; icon: string }[] = [
  { key: 'rotina',  label: 'Rotina',  icon: 'event-note' },
  { key: 'saude',   label: 'Saúde',   icon: 'favorite-border' },
  { key: 'familia', label: 'Família', icon: 'group' },
]

// ─── Tela principal ────────────────────────────────────────────────────────────

export function CareScreen({
  tasks,
  doneIds,
  tasksLoading = false,
  medications,
  medsAdherence,
  medicationsLoading = false,
  medicationsError,
  healthCards,
  healthCardsLoading = false,
  healthCardsError,
  onCreateHealthCard,
  onUpdateHealthCard,
  onDeleteHealthCard,
  weekSummary,
  documentsSlot,
  familyMembers,
  circleName,
  circleMembers,
  familyManagement,
  familySelf,
  familyLifecycle,
  personInfo,
  circleStatus,
  access,
  circleSwitcher,
  onToggleDone,
  onReschedule,
  onAssign,
  onChangeTaskCategory,
  onDeleteTask,
  onCreateTask,
  onRecordDose,
  onUndoDose,
  loadDoseHistory,
  onCreateMedication,
  onUpdateMedication,
  onDeleteMedication,
  topInset = 0,
  bottomInset = 0,
}: {
  tasks: Task[]
  doneIds: Set<string>
  tasksLoading?: boolean
  medications: Medication[]
  medsAdherence: number | null
  medicationsLoading?: boolean
  medicationsError?: string
  healthCards: HealthCard[]
  healthCardsLoading?: boolean
  healthCardsError?: string
  /** Create/update/delete reject on failure so the card form can show the error. */
  onCreateHealthCard: (input: HealthCardInput) => Promise<void>
  onUpdateHealthCard: (cardId: string, input: HealthCardInput) => Promise<void>
  onDeleteHealthCard: (cardId: string) => Promise<void>
  /** Counts of the week's tasks (programadas, concluídas, faltam, perdidas). */
  weekSummary: WeekTaskSummary
  familyMembers: FamilyMember[]
  /** Assisted person's name (the circle's titular). */
  circleName: string
  /** Real circle members for the Família tab. */
  circleMembers: FamilyMember[]
  /** Invite/approve actions, only for members who manage the circle. */
  familyManagement?: FamilyManagement
  /** The viewer's own phone and leaving. */
  familySelf: FamilySelf
  /** The assisted person's birth date and phone, and the "Editar dados" form. */
  personInfo?: FamilyPersonInfo
  /** The circle's mural de recados (Família tab). */
  /** Inactivate / delete for good (managers; present only when one of them applies). */
  familyLifecycle?: FamilyLifecycle
  /** Inactive circle: banner on every tab (data kept, read-only); `onReactivate` for managers. */
  circleStatus: { inactive: boolean; sinceLabel?: string; onReactivate?: () => Promise<void> }
  /** Circle selector (users in more than one circle). */
  circleSwitcher: {
    circles: { id: string; name: string; inactive?: boolean }[]
    activeCircleId: string | null
    onSelect: (circleId: string) => void
    onAdd?: () => void
  }
  /** What the viewer may see/edit (from their circle permissions). */
  access: {
    canSeeRoutine: boolean
    canEditRoutine: boolean
    canSeeHealth: boolean
    canEditHealth: boolean
    /** `ver-documentos`: vê o prontuário (dentro da aba Saúde). */
    canSeeDocuments: boolean
  }
  /** O prontuário (DocumentsSection), pronto para a aba Saúde. */
  documentsSlot?: ReactNode
  onToggleDone: (taskId: string, isDone: boolean) => void
  onReschedule: (taskId: string, time: string) => void
  onAssign: (taskId: string, assignee: string) => void
  onChangeTaskCategory: (taskId: string, category: TaskCategory) => void
  onDeleteTask: (taskId: string) => void
  /** Persists a new task; rejects on failure so the form can show the error. */
  onCreateTask: (input: NewTaskInput) => Promise<void>
  onRecordDose: (medicationId: string, time: string, taken: boolean) => void
  onUndoDose: (medicationId: string, time: string) => void
  loadDoseHistory: (medicationId: string) => Promise<MedicationDoseDoc[]>
  /** Create/update/delete reject on failure so the medication form can show the error. */
  onCreateMedication: (input: MedicationInput) => Promise<void>
  onUpdateMedication: (medicationId: string, input: MedicationInput) => Promise<void>
  onDeleteMedication: (medicationId: string) => Promise<void>
  topInset?: number
  bottomInset?: number
}) {
  const colors = useColors()
  const visibleTabs = TABS.filter(
    (t) => (t.key !== 'rotina' || access.canSeeRoutine) && (t.key !== 'saude' || access.canSeeHealth || access.canSeeDocuments)
  )
  const [selectedTab, setTab] = useState<CareTab>('rotina')
  // Família is always visible, so this never comes out empty.
  const tab = visibleTabs.some((t) => t.key === selectedTab) ? selectedTab : visibleTabs[0].key
  const [newTaskOpen, setNewTaskOpen] = useState(false)
  // 'new' = create form; a Medication = edit form for it; null = closed.
  const [medicationForm, setMedicationForm] = useState<Medication | 'new' | null>(null)
  // Same for the health plan card form.
  const [cardForm, setCardForm] = useState<HealthCard | 'new' | null>(null)
  // Pedido vindo da busca da tela Explorar: abre a aba e, se couber, o formulário. Só atende o que a
  // pessoa pode fazer; o resto vira apenas "abrir a aba".
  const [inviteRequest, setInviteRequest] = useState<number | undefined>(undefined)
  const careRequest = useCareRequest()
  const [handledRequest, setHandledRequest] = useState<number | null>(null)
  if (careRequest && careRequest.id !== handledRequest) {
    setHandledRequest(careRequest.id)
    if (visibleTabs.some((t) => t.key === careRequest.tab)) setTab(careRequest.tab)
    if (careRequest.action === 'nova-tarefa' && access.canEditRoutine) setNewTaskOpen(true)
    if (careRequest.action === 'novo-medicamento' && access.canEditHealth) setMedicationForm('new')
    if (careRequest.action === 'novo-cartao' && access.canEditHealth) setCardForm('new')
    if (careRequest.action === 'convidar') setInviteRequest(careRequest.id)
  }
  const pendingRequestId = careRequest?.id
  useEffect(() => {
    if (pendingRequestId !== undefined) consumeCareRequest(pendingRequestId)
  }, [pendingRequestId])

  return (
    <View className="flex-1 bg-page">
      {/* Topo */}
      <View className="pb-4 bg-page">
        <ScreenHeader topInset={topInset} style={{ marginBottom: 10 }} />
        <View className="px-6">
        <CircleSwitcher {...circleSwitcher} />

        {/* Abas: Rotina / Saúde / Família */}
        <View
          className="flex-row rounded-2xl p-1.5"
          style={{ backgroundColor: colors.tint(0.07) }}
        >
          {visibleTabs.map(({ key, label, icon }) => {
            const isActive = tab === key
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => {
                  setTab(key)
                  setInviteRequest(undefined)
                }}
                className="flex-1 items-center py-2.5 rounded-xl active:opacity-80"
                style={{ backgroundColor: isActive ? colors.heading : 'transparent' }}
              >
                <MaterialIcons
                  name={icon as never}
                  size={16}
                  color={isActive ? colors.onPrimary : colors.muted}
                />
                <Text
                  className="font-hanken-bold text-xs mt-0.5"
                  style={{ color: isActive ? colors.onPrimary : colors.muted }}
                >
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </View>
        </View>
      </View>

      {/* Conteúdo */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 8,
          paddingBottom: bottomInset + 116,
        }}
      >
        {circleStatus.inactive ? (
          <InactiveBanner
            personName={circleName}
            sinceLabel={circleStatus.sinceLabel}
            onReactivate={circleStatus.onReactivate}
          />
        ) : null}

        {tab === 'rotina' ? (
          tasksLoading && tasks.length === 0 ? (
            <Text className="font-hanken text-muted text-sm px-1 py-4">
              Carregando tarefas…
            </Text>
          ) : (
            <>
              {access.canEditRoutine ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Nova tarefa"
                  onPress={() => setNewTaskOpen(true)}
                  className="min-h-[56px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mb-4 active:opacity-90"
                >
                  <MaterialIcons name="add" size={20} color={colors.onPrimary} />
                  <Text className="font-hanken-bold text-base text-onPrimary">Nova tarefa</Text>
                </Pressable>
              ) : null}
              <RoutineView
                tasks={tasks}
                doneIds={doneIds}
                members={familyMembers}
                onToggleDone={(id) => onToggleDone(id, doneIds.has(id))}
                onReschedule={onReschedule}
                onAssign={onAssign}
                onChangeCategory={onChangeTaskCategory}
                onDelete={onDeleteTask}
                readOnly={!access.canEditRoutine}
                medications={medications}
                canRecordDoses={access.canEditHealth}
                onRecordDose={onRecordDose}
              />
            </>
          )
        ) : tab === 'saude' ? (
          <HealthView
            medications={medications}
            medsAdherence={medsAdherence}
            medicationsLoading={medicationsLoading}
            medicationsError={medicationsError}
            healthCards={healthCards}
            healthCardsLoading={healthCardsLoading}
            healthCardsError={healthCardsError}
            onAddHealthCard={() => setCardForm('new')}
            onEditHealthCard={setCardForm}
            weekSummary={weekSummary}
            onRecordDose={onRecordDose}
            onUndoDose={onUndoDose}
            loadDoseHistory={loadDoseHistory}
            onAddMedication={() => setMedicationForm('new')}
            onEditMedication={setMedicationForm}
            readOnly={!access.canEditHealth}
            healthHidden={!access.canSeeHealth}
            documentsSlot={access.canSeeDocuments ? documentsSlot : undefined}
          />
        ) : (
          <FamilyView inviteRequest={inviteRequest} circleName={circleName} members={circleMembers} management={familyManagement} self={familySelf} lifecycle={familyLifecycle} personInfo={personInfo} />
        )}
      </ScrollView>

      {/* Rendered only while open so each opening starts with a clean form. */}
      {newTaskOpen ? (
        <NewTaskModal
          members={familyMembers}
          onClose={() => setNewTaskOpen(false)}
          onSubmit={onCreateTask}
        />
      ) : null}

      {cardForm === 'new' ? (
        <HealthCardModal cards={healthCards} onClose={() => setCardForm(null)} onSubmit={onCreateHealthCard} />
      ) : cardForm ? (
        <HealthCardModal
          card={cardForm}
          cards={healthCards}
          onClose={() => setCardForm(null)}
          onSubmit={(input) => onUpdateHealthCard(cardForm.id, input)}
          onDelete={() => onDeleteHealthCard(cardForm.id)}
        />
      ) : null}

      {medicationForm === 'new' ? (
        <MedicationModal onClose={() => setMedicationForm(null)} onSubmit={onCreateMedication} />
      ) : medicationForm ? (
        <MedicationModal
          medication={medicationForm}
          onClose={() => setMedicationForm(null)}
          onSubmit={(input) => onUpdateMedication(medicationForm.id, input)}
          onDelete={() => onDeleteMedication(medicationForm.id)}
        />
      ) : null}

    </View>
  )
}