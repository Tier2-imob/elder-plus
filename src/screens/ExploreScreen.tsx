import { ConnectionErrorCard } from '@/components/ConnectionErrorCard'
import { EmergencyContactModal } from '@/components/EmergencyContactModal'
import { EmergencyCallCard } from '@/components/EmergencyCallCard'
import { EmergencyMissingCard } from '@/components/EmergencyMissingCard'
import { ScreenHeader } from '@/components/ScreenHeader'
import { SearchBox } from '@/components/SearchBox'
import type { SearchCapabilities, SearchEntry } from '@/services/search'
import { TaskCard } from '@/components/care/TaskCard'
import type { FamilyMember, Task, TaskCategory } from '@/components/care/types'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useColors } from '@/theme/theme-context'

const NO_CAPABILITIES: SearchCapabilities = {
  hasCircle: false,
  seeRoutine: false,
  editRoutine: false,
  seeHealth: false,
  editHealth: false,
  seeDocuments: false,
  manageMembers: false,
}

export function ExploreScreen({
  name,
  showNextTask = false,
  nearestTask = null,
  nearestTaskCircleName,
  nearestTaskDone = false,
  taskLoading = false,
  familyMembers = [],
  onToggleTaskDone,
  onRescheduleTask,
  onAssignTask,
  onChangeTaskCategory,
  onDeleteTask,
  taskReadOnly = false,
  topInset = 0,
  bottomInset = 0,
  onOpenDocuments,
  connectionError = false,
  onRetry,
  emergencyMissing = false,
  emergencyContacts,
  onCreateEmergencyContact,
  searchCapabilities = NO_CAPABILITIES,
  onSearchSelect,
}: {
  name?: string
  showNextTask?: boolean
  nearestTask?: Task | null
  /** Name of the circle the task belongs to, shown as a tag above the card. */
  nearestTaskCircleName?: string
  nearestTaskDone?: boolean
  taskLoading?: boolean
  familyMembers?: FamilyMember[]
  onToggleTaskDone?: (taskId: string) => void
  onRescheduleTask?: (taskId: string, time: string) => void
  onAssignTask?: (taskId: string, assignee: string) => void
  onChangeTaskCategory?: (taskId: string, category: TaskCategory) => void
  onDeleteTask?: (taskId: string) => void
  /** Viewer can see but not edit the routine. */
  taskReadOnly?: boolean
  topInset?: number
  bottomInset?: number
  onOpenDocuments?: () => void
  /** The circles/tasks could not be loaded (no connection): shows a message with "Tentar de novo". */
  connectionError?: boolean
  onRetry?: () => void
  /** The account has no emergency contact: the red alert card shows above everything else. */
  emergencyMissing?: boolean
  /** O primeiro contato de emergência cadastrado: o botão de emergência liga para ele. */
  emergencyContacts?: { name: string; phone: string }[]
  /** Registers the contact typed in the card's form. Rejects on failure. */
  onCreateEmergencyContact?: (fields: { name: string; phone: string; relation: string }) => Promise<void>
  /** O que a pessoa pode usar (decide quais atalhos a busca mostra). */
  searchCapabilities?: SearchCapabilities
  /** A pessoa tocou num resultado da busca. */
  onSearchSelect?: (entry: SearchEntry) => void
}) {
  const colors = useColors()
  const [emergencyFormOpen, setEmergencyFormOpen] = useState(false)
  const greeting = name ? `Bem-vindo(a), ${name}` : 'Bem-vindo(a) de volta'

  return (
    <View className="flex-1 bg-page">
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingBottom: bottomInset + 116 }}
      keyboardShouldPersistTaps="handled"
    >
      {/* The profile picture and the Elder+ mark (to "Minha conta"): the same fixed spot as in Cuidados. */}
      <ScreenHeader
        topInset={topInset}
        style={{ marginBottom: 20 }}
        right={
          onOpenDocuments ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Meus documentos"
                       onPress={onOpenDocuments} hitSlop={8} className="active:opacity-60">
              <MaterialIcons name="folder" size={24} color={colors.heading} />
            </Pressable>
          ) : undefined
        }
      />
      <View className="px-6">
        {/* Card de boas-vindas, com a busca de telas e ações. */}
        <View className="rounded-2xl bg-primary p-5 mb-7">
          <Text className="font-hanken-bold text-onPrimary text-lg mb-1">{greeting}</Text>
          <Text className="font-hanken text-onPrimary/70 text-sm leading-5 mb-4">
            O que você precisa encontrar hoje?
          </Text>

          <SearchBox can={searchCapabilities} onSelect={(entry) => onSearchSelect?.(entry)} />
        </View>

        {/* Alerta: sem contato de emergência, o card vermelho vem logo abaixo do card de boas-vindas. */}
        {emergencyMissing && onCreateEmergencyContact ? (
          <EmergencyMissingCard onPress={() => setEmergencyFormOpen(true)} />
        ) : emergencyContacts && emergencyContacts.length > 0 ? (
          <EmergencyCallCard contacts={emergencyContacts} />
        ) : null}

        {/* Próxima tarefa — só quando há usuário logado */}
        {connectionError && onRetry ? (
          <View className="mb-7">
            <ConnectionErrorCard
              message="Não foi possível carregar suas tarefas e seus círculos. Verifique sua conexão com a internet e tente de novo."
              onRetry={onRetry}
            />
          </View>
        ) : showNextTask ? (
          // TaskCard carries its own mb-4, so the section trims its margin to keep the same 28px gap.
          <View className={!taskLoading && nearestTask ? 'mb-3' : 'mb-7'}>
            <Text className="font-hanken-bold text-heading text-3xl mb-2">Próxima tarefa</Text>
            {taskLoading ? (
              <View className="flex-row items-center gap-3.5 p-3.5 rounded-2xl bg-surface">
                <View className="w-[46px] h-[46px] rounded-2xl items-center justify-center bg-primary/10">
                  <MaterialIcons name="schedule" size={22} color={colors.heading} />
                </View>
                <View className="flex-1">
                  <Text className="font-hanken text-muted text-[13px]">Carregando…</Text>
                </View>
              </View>
            ) : nearestTask ? (
              // Mesmo card da tela Cuidados (formato e ações: concluir, adiar, atribuir).
              <>
              {nearestTaskCircleName ? (
                <View
                  accessible
                  accessibilityLabel={`Círculo de ${nearestTaskCircleName}`}
                  className="self-start flex-row items-center gap-1.5 rounded-full px-3 py-1.5 mb-2 bg-primary"
                >
                  <MaterialIcons name="diversity-3" size={16} color={colors.onPrimary} />
                  <Text numberOfLines={1} className="font-hanken-bold text-onPrimary text-sm">
                    {nearestTaskCircleName}
                  </Text>
                </View>
              ) : null}
              <TaskCard
                task={nearestTask}
                done={nearestTaskDone}
                members={familyMembers}
                onToggleDone={() => onToggleTaskDone?.(nearestTask.id)}
                onReschedule={(time) => onRescheduleTask?.(nearestTask.id, time)}
                onAssign={(assignee) => onAssignTask?.(nearestTask.id, assignee)}
                onChangeCategory={
                  onChangeTaskCategory ? (category) => onChangeTaskCategory(nearestTask.id, category) : undefined
                }
                onDelete={onDeleteTask ? () => onDeleteTask(nearestTask.id) : undefined}
                readOnly={taskReadOnly}
                flat
              />
              </>
            ) : (
              <View className="flex-row items-center gap-3.5 p-3.5 rounded-2xl bg-surface">
                <View className="w-[46px] h-[46px] rounded-2xl items-center justify-center bg-primary/10">
                  <MaterialIcons name="event-available" size={22} color={colors.heading} />
                </View>
                <View className="flex-1">
                  <Text className="font-hanken text-muted text-[13px]">Nenhuma tarefa pendente</Text>
                </View>
              </View>
            )}
          </View>
        ) : null}
      </View>
    </ScrollView>

    {emergencyFormOpen && onCreateEmergencyContact ? (
      <EmergencyContactModal
        existing={[]}
        onClose={() => setEmergencyFormOpen(false)}
        onSubmit={onCreateEmergencyContact}
      />
    ) : null}
    </View>
  )
}
