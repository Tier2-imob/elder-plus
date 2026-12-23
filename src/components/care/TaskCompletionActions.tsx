import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { useCareTasks } from '@/state/care-tasks-context'

import { ProofButton } from './ProofButton'
import { ProofModal } from './ProofModal'
import { GhostButton } from './TaskPickers'
import type { Task } from './types'
import { useColors } from '@/theme/theme-context'


function GreenButton({
  label,
  accessibilityLabel,
  icon,
  filled,
  onPress,
}: {
  label: string
  accessibilityLabel: string
  icon: keyof typeof MaterialIcons.glyphMap
  /** The done state: a solid light green; otherwise an outlined one. */
  filled?: boolean
  onPress: () => void
}) {
  const colors = useColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="flex-row items-center gap-2 px-4 py-2.5 rounded-full active:opacity-70"
      style={{
        backgroundColor: filled ? colors.successFill : colors.successTint(0.10),
        borderWidth: filled ? 0 : 1.4,
        borderColor: colors.successFill,
      }}
    >
      <MaterialIcons name={icon} size={16} color={filled ? colors.successDark : colors.success} />
      <Text className="font-hanken-bold text-sm" style={{ color: filled ? colors.successDark : colors.success }}>
        {label}
      </Text>
    </Pressable>
  )
}

/**
 * How a task gets concluded, for the person looking at it:
 * - with `concluir-tarefas`: "Concluir" (and undo), and, when the person in charge reported it as done,
 *   "Confirmar" or "Voltar a pendente";
 * - without it, the person in charge: "Marquei como feita" (a report a manager must confirm), and
 *   undoing their own report;
 * - anybody else: just the state, no button.
 * Used by the task card and by its details window. Renders nothing when there is nothing to do.
 */
export function TaskCompletionActions({
  task,
  done,
  onToggleDone,
}: {
  task: Task
  done: boolean
  /** Concludes the task (or undoes it, when it is already concluded). */
  onToggleDone: () => void
}) {
  const colors = useColors()
  const { canComplete, me, report, reportWithProof, clearReport } = useCareTasks()
  const [proofOpen, setProofOpen] = useState(false)
  const awaiting = !done ? task.awaiting : undefined
  const isAssignee = !!me && task.assigneeId === me.uid
  const reportedByMe = !!awaiting && !!me && awaiting.uid === me.uid

  if (done) {
    return canComplete ? (
      <GreenButton filled icon="check" label="Concluída" accessibilityLabel="Desmarcar como concluída" onPress={onToggleDone} />
    ) : (
      <View className="flex-row items-center gap-2 px-4 py-2.5 rounded-full" style={{ backgroundColor: colors.successFill }}>
        <MaterialIcons name="check" size={16} color={colors.successDark} />
        <Text className="font-hanken-bold text-sm" style={{ color: colors.successDark }}>
          Concluída
        </Text>
      </View>
    )
  }

  if (awaiting) {
    if (canComplete) {
      return (
        <>
          <GreenButton
            icon="check"
            label="Confirmar"
            accessibilityLabel={`Confirmar que a tarefa foi feita, avisada por ${awaiting.name}`}
            onPress={onToggleDone}
          />
          <GhostButton label="Voltar a pendente" icon="undo" onPress={() => void clearReport(task.id)} />
          <ProofButton task={task} />
        </>
      )
    }
    return reportedByMe ? <GhostButton label="Desfazer aviso" icon="undo" onPress={() => void clearReport(task.id)} /> : null
  }

  if (canComplete) {
    return <GreenButton icon="check" label="Concluir" accessibilityLabel="Marcar como concluída" onPress={onToggleDone} />
  }
  if (isAssignee && task.requireProof) {
    // Quem criou a tarefa exigiu comprovante: o aviso só sai com a foto ou o PDF anexado.
    return (
      <>
        <GreenButton
          icon="attach-file"
          label="Anexar comprovante"
          accessibilityLabel="Anexar o comprovante para avisar que a tarefa foi feita"
          onPress={() => setProofOpen(true)}
        />
        {proofOpen ? (
          <ProofModal taskTitle={task.title} onClose={() => setProofOpen(false)} onSend={(file) => reportWithProof(task.id, file)} />
        ) : null}
      </>
    )
  }
  if (isAssignee) {
    return (
      <GreenButton
        icon="how-to-reg"
        label="Marquei como feita"
        accessibilityLabel="Avisar que a tarefa foi feita, para o responsável confirmar"
        onPress={() => void report(task.id)}
      />
    )
  }
  return null
}

/** The line under the task that says who reported it and that a manager still has to confirm it. */
export function AwaitingNote({ task, done }: { task: Task; done: boolean }) {
  const colors = useColors()
  const { me } = useCareTasks()
  if (done || !task.awaiting) return null
  const mine = !!me && task.awaiting.uid === me.uid
  return (
    <View className="flex-row items-center gap-1.5 mb-3">
      <MaterialIcons name="hourglass-top" size={15} color={colors.warn} />
      <Text className="flex-1 font-hanken-medium text-[13px]" style={{ color: colors.warn }}>
        {mine ? 'Você avisou que fez. Aguardando confirmação.' : `${task.awaiting.name} avisou que fez. Aguardando confirmação.`}
      </Text>
    </View>
  )
}
