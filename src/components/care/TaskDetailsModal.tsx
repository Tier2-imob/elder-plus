import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import {
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'

import { useCareTasks } from '@/state/care-tasks-context'

import { ProofButton } from './ProofButton'
import { AwaitingNote, TaskCompletionActions } from './TaskCompletionActions'
import { CancelButton, Chip, GhostButton, MemberOptions, ModalSheet, TimeOptions } from './TaskPickers'
import {
  statusChip,
  TASK_CATEGORIES,
  categoryMetaOf,
  type FamilyMember,
  type Task,
  type TaskCategory,
  type TaskStatus,
} from './types'
import { Modal, useColors, useTheme } from '@/theme/theme-context'

const pad = (n: number) => String(n).padStart(2, '0')

// Manual formatting keeps the output identical on every device (no dependency on Intl support).
function formatCreatedAt(date: Date) {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function DetailRow({ icon, label, value, muted = false, action }: {
  icon: string
  label: string
  value: string
  muted?: boolean
  /** Botão sob o valor (ex.: "Ver comprovante"). */
  action?: React.ReactNode
}) {
  const colors = useColors()
  return (
    <View className="flex-row items-start gap-3 py-3 border-b border-hairline">
      <MaterialIcons name={icon as never} size={18} color={colors.muted} style={{ marginTop: 1 }} />
      <View className="flex-1">
        <Text className="font-hanken-medium text-muted text-xs mb-0.5">{label}</Text>
        <Text className={`text-[14.5px] leading-5 ${muted ? 'font-hanken text-muted' : 'font-hanken-medium text-ink'}`}>
          {value}
        </Text>
        {action ? <View className="flex-row mt-2">{action}</View> : null}
      </View>
    </View>
  )
}

/**
 * Task details. Adiar/Atribuir/Categoria swap the modal's content in place instead of opening a
 * second Modal: iOS ignores presenting a Modal while another one is still on screen. A tap outside
 * the card closes it.
 */
export function TaskDetailsModal({
  visible,
  task,
  done,
  members,
  onClose,
  onToggleDone,
  onReschedule,
  onAssign,
  onChangeCategory,
  readOnly = false,
}: {
  visible: boolean
  task: Task
  done: boolean
  members: FamilyMember[]
  onClose: () => void
  onToggleDone: () => void
  onReschedule: (time: string) => void
  onAssign: (assignee: string) => void
  /** Omitted: the category is shown but not editable. */
  onChangeCategory?: (category: TaskCategory) => void
  /** Viewer without `editar-rotina`: details only, no actions. */
  readOnly?: boolean
}) {
  const colors = useColors()
  const { contrast } = useTheme()
  const [view, setView] = useState<'details' | 'reschedule' | 'assign' | 'category'>('details')
  const [confirmSeriesDelete, setConfirmSeriesDelete] = useState(false)
  const { removeSeriesFrom, canComplete, me } = useCareTasks()
  // O comprovante só abre para quem criou a tarefa e para quem conclui tarefas (a regra do Storage é a mesma).
  const canSeeProof = !!task.proof && (canComplete || (!!me && task.createdByUid === me.uid))

  const category = categoryMetaOf(task)
  const status: TaskStatus = done ? 'concluida' : task.awaiting ? 'aguardando' : (task.status ?? 'pendente')
  const statusMeta = statusChip(status, colors, contrast)
  // Seeded tasks predate the createdAt/createdBy fields.
  const isInitialTask = !task.createdAt && !task.createdBy

  function close() {
    setView('details')
    setConfirmSeriesDelete(false)
    onClose()
  }

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={close}>
      <ModalSheet onClose={close} maxHeight="85%">
          {view === 'category' && onChangeCategory ? (
            <>
              <Text className="font-hanken-extrabold text-heading text-lg mb-4">Categoria</Text>
              <View className="flex-row flex-wrap gap-2">
                {(Object.keys(TASK_CATEGORIES) as TaskCategory[]).map((key) => (
                  <Chip
                    key={key}
                    label={TASK_CATEGORIES[key].label}
                    color={TASK_CATEGORIES[key].color}
                    active={!task.customCategory && (task.category ?? 'outro') === key}
                    onPress={() => {
                      onChangeCategory(key)
                      setView('details')
                    }}
                  />
                ))}
              </View>
              <CancelButton label="Voltar" onPress={() => setView('details')} />
            </>
          ) : view === 'reschedule' ? (
            <>
              <Text className="font-hanken-extrabold text-heading text-lg mb-4">Adiar para</Text>
              <TimeOptions
                selected={task.time}
                labelPrefix="Adiar para"
                onPick={(time) => {
                  onReschedule(time)
                  setView('details')
                }}
              />
              <CancelButton label="Voltar" onPress={() => setView('details')} />
            </>
          ) : view === 'assign' ? (
            <>
              <Text className="font-hanken-extrabold text-heading text-lg mb-4">Atribuir responsável</Text>
              <MemberOptions
                members={members}
                onPick={(name) => {
                  onAssign(name)
                  setView('details')
                }}
              />
              <CancelButton label="Voltar" onPress={() => setView('details')} />
            </>
          ) : (
            <>
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Cabeçalho: ícone + tags */}
                <View className="flex-row items-center gap-3 mb-3">
                  <View
                    className="w-12 h-12 rounded-2xl items-center justify-center"
                    style={{ backgroundColor: done ? colors.successFill : `${category.color}1A` }}
                  >
                    <MaterialIcons
                      name={done ? 'check' : category.icon}
                      size={24}
                      color={done ? colors.success : colors.legible(category.color)}
                    />
                  </View>
                  <View className="flex-1 flex-row flex-wrap gap-2">
                    <View className="px-2.5 py-1 rounded-full" style={{ backgroundColor: `${category.color}1A` }}>
                      <Text className="font-hanken-bold text-[11px]" style={{ color: colors.legible(category.color) }}>
                        {category.label}
                      </Text>
                    </View>
                    <View className="px-2.5 py-1 rounded-full" style={{ backgroundColor: statusMeta.bg }}>
                      <Text className="font-hanken-bold text-[11px]" style={{ color: statusMeta.color }}>
                        {statusMeta.label}
                      </Text>
                    </View>
                  </View>
                </View>

                <Text className="font-hanken-extrabold text-heading text-[20px] leading-6 mb-2">{task.title}</Text>

                <DetailRow icon="schedule" label="Quando" value={`${task.day} · ${task.time}`} />
                {task.repeats ? <DetailRow icon="repeat" label="Repete" value={task.repeats} /> : null}
                <DetailRow
                  icon="person"
                  label="Responsável"
                  value={task.assignee ?? 'Ninguém atribuído'}
                  muted={!task.assignee}
                />
                {task.requireProof ? (
                  <DetailRow
                    icon="attach-file"
                    label="Comprovante"
                    value={task.proof ? 'Enviado pelo responsável' : 'Exigido: o responsável precisa anexar foto ou PDF para avisar que fez'}
                    muted={!task.proof}
                    action={canSeeProof ? <ProofButton task={task} /> : undefined}
                  />
                ) : null}
                <DetailRow
                  icon="notes"
                  label="Descrição"
                  value={task.description ?? 'Sem descrição'}
                  muted={!task.description}
                />
                <DetailRow
                  icon="event"
                  label="Criada em"
                  value={task.createdAt ? formatCreatedAt(task.createdAt) : isInitialTask ? 'Tarefa inicial do Elder+' : '—'}
                  muted={!task.createdAt}
                />
                <DetailRow
                  icon="person-outline"
                  label="Criada por"
                  value={task.createdBy ?? (isInitialTask ? 'Elder+' : '—')}
                  muted={!task.createdBy}
                />
              </ScrollView>

              {/* Ações (as mesmas do card) */}
              <View className="mt-4">
                <AwaitingNote task={task} done={done} />
              </View>
              <View className="flex-row flex-wrap items-center gap-2">
                <TaskCompletionActions task={task} done={done} onToggleDone={onToggleDone} />
                {readOnly ? null : (
                  <>
                    <GhostButton label="Adiar" icon="access-time" onPress={() => setView('reschedule')} />
                    <GhostButton label="Atribuir" icon="person-add" onPress={() => setView('assign')} />
                    {onChangeCategory ? (
                      <GhostButton label="Categoria" icon="label-outline" onPress={() => setView('category')} />
                    ) : null}
                  </>
                )}
              </View>

              {task.seriesId && !readOnly ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={confirmSeriesDelete ? 'Confirmar: excluir esta tarefa e as próximas da série' : 'Excluir esta tarefa e as próximas da série'}
                  onPress={() => {
                    if (!confirmSeriesDelete) return setConfirmSeriesDelete(true)
                    void removeSeriesFrom(task.id)
                    close()
                  }}
                  className="min-h-[48px] items-center justify-center mt-3 rounded-2xl active:opacity-70"
                  style={{ backgroundColor: colors.dangerTint(0.08) }}
                >
                  <Text className="font-hanken-bold text-sm" style={{ color: colors.danger }}>
                    {confirmSeriesDelete ? 'Toque de novo para confirmar' : 'Excluir esta e as próximas'}
                  </Text>
                </Pressable>
              ) : null}

              <CancelButton label="Fechar" onPress={close} />
            </>
          )}
      </ModalSheet>
    </Modal>
  )
}
