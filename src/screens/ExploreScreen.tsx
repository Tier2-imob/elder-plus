import { ConnectionErrorCard } from '@/components/ConnectionErrorCard'
import { Logo } from '@/components/Logo'
import { TaskCard } from '@/components/care/TaskCard'
import type { FamilyMember, Task, TaskCategory } from '@/components/care/types'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, ScrollView, Text, View } from 'react-native'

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
  onOpenAccount,
  connectionError = false,
  onRetry,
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
  onOpenAccount?: () => void
  /** The circles/tasks could not be loaded (no connection): shows a message with "Tentar de novo". */
  connectionError?: boolean
  onRetry?: () => void
}) {
  const greeting = name ? `Bem-vindo(a), ${name}` : 'Bem-vindo(a) de volta'

  return (
    <View className="flex-1 bg-offwhite">
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingTop: topInset + 20, paddingBottom: bottomInset + 116 }}
      keyboardShouldPersistTaps="handled"
    >
      <View className="flex-row items-center justify-between px-7 mb-5">
        {/* Profile button: the icon and the Elder+ mark are one tap target ("Minha conta", where
            signing out lives). */}
        {onOpenAccount ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Minha conta"
            onPress={onOpenAccount}
            className="min-h-[48px] flex-row items-center gap-2 pr-2 active:opacity-60"
          >
            <MaterialIcons name="account-circle" size={30} color="#11375C" />
            <Logo size="sm" style={{ width: 80, height: 24 }} />
          </Pressable>
        ) : (
          <Logo size="sm" style={{ width: 80, height: 24 }} />
        )}
        {onOpenDocuments ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Meus documentos"
                     onPress={onOpenDocuments} hitSlop={8} className="active:opacity-60">
            <MaterialIcons name="folder" size={24} color="#11375C" />
          </Pressable>
        ) : null}
      </View>
      <View className="px-6">
        {/* Card de boas-vindas. A busca está reservada: ainda não faz nada e diz que vem em breve. */}
        <View className="rounded-2xl bg-navy p-5 mb-7">
          <Text className="font-hanken-bold text-white text-lg mb-1">{greeting}</Text>
          <Text className="font-hanken text-white/70 text-sm leading-5 mb-4">
            O que você precisa encontrar hoje?
          </Text>

          <View
            accessible
            accessibilityLabel="Busca. Disponível em breve."
            accessibilityState={{ disabled: true }}
            className="flex-row items-center gap-2.5 rounded-2xl bg-white/10 px-4 py-3.5"
          >
            <MaterialIcons name="search" size={20} color="rgba(255,255,255,0.7)" />
            <Text className="flex-1 font-hanken text-white/70 text-sm">Buscar…</Text>
            <View className="rounded-full bg-white/15 px-2.5 py-1">
              <Text className="font-hanken-bold text-white text-xs">Em breve</Text>
            </View>
          </View>
        </View>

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
            <Text className="font-hanken-bold text-navy text-3xl mb-2">Próxima tarefa</Text>
            {taskLoading ? (
              <View className="flex-row items-center gap-3.5 p-3.5 rounded-2xl bg-white">
                <View className="w-[46px] h-[46px] rounded-2xl items-center justify-center bg-navy/10">
                  <MaterialIcons name="schedule" size={22} color="#11375C" />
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
                  className="self-start flex-row items-center gap-1.5 rounded-full px-3 py-1.5 mb-2 bg-navy"
                >
                  <MaterialIcons name="diversity-3" size={16} color="#FFFFFF" />
                  <Text numberOfLines={1} className="font-hanken-bold text-white text-sm">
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
              <View className="flex-row items-center gap-3.5 p-3.5 rounded-2xl bg-white">
                <View className="w-[46px] h-[46px] rounded-2xl items-center justify-center bg-navy/10">
                  <MaterialIcons name="event-available" size={22} color="#11375C" />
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
    </View>
  )
}
