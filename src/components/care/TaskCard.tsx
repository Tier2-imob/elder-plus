import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { AwaitingNote, TaskCompletionActions } from './TaskCompletionActions'
import { TaskDetailsModal } from './TaskDetailsModal'
import { GhostButton, MemberOptions, PickerModal, TimeOptions } from './TaskPickers'
import {
  statusChip,
  categoryMetaOf,
  type FamilyMember,
  type Task,
  type TaskCategory,
  type TaskStatus,
} from './types'
import { Modal, useColors, useTheme } from '@/theme/theme-context'

type Rect = { x: number; y: number; width: number; height: number }

/**
 * Delete mode for a card: a transparent full-screen layer (a Modal, so it also covers the header,
 * the tabs and the FloatingNav) with a translucent red box drawn exactly over the card and the
 * delete button in its centre. Any tap outside the button cancels.
 */
function DeleteOverlay({
  rect,
  title,
  onDelete,
  onDismiss,
}: {
  rect: Rect
  title: string
  onDelete: () => void
  onDismiss: () => void
}) {
  const colors = useColors()
  return (
    // Translucent bars: the Modal then spans the whole window, matching measureInWindow coordinates.
    <Modal
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onDismiss}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cancelar exclusão"
        onPress={onDismiss}
        style={{ flex: 1 }}
      >
        <View
          pointerEvents="box-none"
          className="absolute items-center justify-center rounded-3xl"
          style={{
            top: rect.y,
            left: rect.x,
            width: rect.width,
            height: rect.height,
            backgroundColor: colors.dangerTint(0.55),
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Excluir a tarefa ${title}`}
            onPress={onDelete}
            className="min-h-[56px] flex-row items-center gap-2 px-6 rounded-full bg-surface active:opacity-80"
          >
            <MaterialIcons name="delete-outline" size={22} color={colors.danger} />
            <Text className="font-hanken-bold text-base" style={{ color: colors.danger }}>
              Excluir tarefa
            </Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  )
}

export function TaskCard({
  task,
  done,
  members,
  onToggleDone,
  onReschedule,
  onAssign,
  onChangeCategory,
  onDelete,
  readOnly = false,
  flat = false,
}: {
  task: Task
  done: boolean
  members: FamilyMember[]
  onToggleDone: () => void
  onReschedule: (time: string) => void
  onAssign: (assignee: string) => void
  onChangeCategory?: (category: TaskCategory) => void
  /** Enables delete mode (touch and hold the card). */
  onDelete?: () => void
  /** Viewer without `editar-rotina`: no actions, no delete, details without edits. */
  readOnly?: boolean
  /** No border and no shadow (Explore). */
  flat?: boolean
}) {
  const colors = useColors()
  const { contrast } = useTheme()
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [deleteRect, setDeleteRect] = useState<Rect | null>(null)
  const cardRef = useRef<View>(null)

  const canDelete = !readOnly && !!onDelete

  function enterDeleteMode() {
    if (!canDelete) return
    cardRef.current?.measureInWindow((x, y, width, height) => setDeleteRect({ x, y, width, height }))
  }

  const category = categoryMetaOf(task)
  const status: TaskStatus = done ? 'concluida' : task.awaiting ? 'aguardando' : (task.status ?? 'pendente')
  const statusMeta = statusChip(status, colors, contrast)

  return (
    // The modals are siblings of the card, not children: RN touch handling bubbles through the React
    // tree, so a tap inside a modal would otherwise reach the card's onPress.
    <>
    {/* Tapping anywhere on the card opens the details; the inner buttons keep their own action.
        accessible={false} keeps those buttons reachable by screen readers; the top-right button is
        the accessible entry point for the details. */}
    <Pressable
      ref={cardRef}
      accessible={false}
      onPress={() => setDetailsOpen(true)}
      onLongPress={canDelete ? enterDeleteMode : undefined}
      delayLongPress={450}
      className={flat ? 'rounded-3xl mb-4 p-5 active:opacity-90' : 'rounded-3xl border mb-4 p-5 active:opacity-90'}
      style={{
        ...(flat
          ? {}
          : { borderColor: done ? colors.successFill : colors.hairline }),
        backgroundColor: done ? colors.successSoft : colors.onPrimary,
      }}
    >
      {/* Linha superior: ícone da categoria + tags + detalhes */}
      <View className="flex-row items-center gap-2 mb-4">
        <View
          className="w-14 h-14 rounded-2xl items-center justify-center"
          style={{ backgroundColor: done ? colors.successFill : `${category.color}1A` }}
        >
          <MaterialIcons
            name={done ? 'check' : category.icon}
            size={26}
            color={done ? colors.success : colors.legible(category.color)}
          />
        </View>

        <View className="flex-1 flex-row flex-wrap items-center justify-end gap-2">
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

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver detalhes de ${task.title}`}
          // Screen readers can't reliably "touch and hold": delete is offered as an action here.
          accessibilityHint={canDelete ? 'Toque e segure o card para excluir a tarefa' : undefined}
          accessibilityActions={canDelete ? [{ name: 'delete', label: 'Excluir tarefa' }] : undefined}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'delete') enterDeleteMode()
          }}
          onPress={() => setDetailsOpen(true)}
          hitSlop={8}
          className="w-8 h-8 rounded-full items-center justify-center active:opacity-70"
          style={{ backgroundColor: colors.tint(0.06) }}
        >
          <MaterialIcons name="info-outline" size={18} color={colors.heading} />
        </Pressable>
      </View>

      {/* Título */}
      <Text
        className="font-hanken-extrabold text-[19px] leading-6 mb-3"
        style={{
          color: done ? colors.muted : colors.heading,
          textDecorationLine: done ? 'line-through' : 'none',
        }}
      >
        {task.title}
      </Text>

      {/* Horário e dia */}
      <View className="flex-row items-center gap-4 mb-3">
        <View className="flex-row items-center gap-1.5">
          <MaterialIcons name="schedule" size={16} color={done ? colors.muted : colors.muted} />
          <Text
            className="font-hanken-bold text-base"
            style={{ color: done ? colors.muted : colors.heading }}
          >
            {task.time}
          </Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <MaterialIcons name="calendar-today" size={16} color={done ? colors.muted : colors.muted} />
          <Text className="font-hanken text-sm" style={{ color: done ? colors.muted : colors.muted }}>
            {task.day}
          </Text>
        </View>
        {task.repeats ? (
          <View className="flex-row items-center gap-1.5">
            <MaterialIcons name="repeat" size={16} color={colors.muted} />
            <Text className="font-hanken text-sm" style={{ color: colors.muted }}>
              Repete
            </Text>
          </View>
        ) : null}
      </View>

      {/* Responsável */}
      {task.assignee ? (
        <View className="flex-row items-center gap-1.5 mb-3">
          <MaterialIcons name="person" size={15} color={done ? colors.muted : colors.legible(category.color)} />
          <Text className="font-hanken-medium text-[13px]" style={{ color: done ? colors.muted : colors.ink }}>
            {task.assignee}
          </Text>
        </View>
      ) : null}

      <AwaitingNote task={task} done={done} />

      {/* Ações: concluir (conforme a permissão de quem vê) e, para quem edita a rotina, adiar e atribuir */}
      <View className="flex-row flex-wrap items-center gap-2">
        <TaskCompletionActions task={task} done={done} onToggleDone={onToggleDone} />
        {readOnly ? null : (
          <>
            <GhostButton label="Adiar" icon="access-time" onPress={() => setRescheduleOpen(true)} />
            <GhostButton label="Atribuir" icon="person-add" onPress={() => setAssignOpen(true)} />
          </>
        )}
      </View>
    </Pressable>

      {/* Modal: Adiar */}
      <PickerModal visible={rescheduleOpen} title="Adiar para" onClose={() => setRescheduleOpen(false)}>
        <TimeOptions
          labelPrefix="Adiar para"
          onPick={(time) => {
            setRescheduleOpen(false)
            onReschedule(time)
          }}
        />
      </PickerModal>

      {/* Modal: Atribuir */}
      <PickerModal visible={assignOpen} title="Atribuir responsável" onClose={() => setAssignOpen(false)}>
        <MemberOptions
          members={members}
          onPick={(name) => {
            setAssignOpen(false)
            onAssign(name)
          }}
        />
      </PickerModal>

      {/* Modal: Detalhes */}
      <TaskDetailsModal
        visible={detailsOpen}
        task={task}
        done={done}
        members={members}
        onClose={() => setDetailsOpen(false)}
        onToggleDone={onToggleDone}
        onReschedule={onReschedule}
        onAssign={onAssign}
        onChangeCategory={onChangeCategory}
        readOnly={readOnly}
      />

      {deleteRect && canDelete && onDelete ? (
        <DeleteOverlay
          rect={deleteRect}
          title={task.title}
          onDismiss={() => setDeleteRect(null)}
          onDelete={() => {
            setDeleteRect(null)
            onDelete()
          }}
        />
      ) : null}
    </>
  )
}
