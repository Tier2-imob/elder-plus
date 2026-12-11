import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useNearestTask } from '@/hooks/useNearestTask'
import { ExploreScreen } from '@/screens/ExploreScreen'
import { canEditCircleData, hasPermission, isAssignable } from '@/services/circle-rules'
import { useAccount } from '@/state/account-context'
import { useEmergencyContacts } from '@/state/emergency-contacts-context'
import { toFamilyMember, useCircle } from '@/state/circle-context'

export default function Explore() {
  const insets = useSafeAreaInsets()
  const { account } = useAccount()
  const {
    task: nearestTask,
    done: nearestTaskDone,
    loading: taskLoading,
    toggleDone,
    reschedule,
    assign,
    changeCategory,
    remove,
  } = useNearestTask(account?.uid)
  const { circle, circles, membership, members, circleLoadError, retryCircle } = useCircle()
  const emergency = useEmergencyContacts()

  return (
    <ExploreScreen
      name={account?.name}
      // The card needs a circle the viewer can read the routine of.
      showNextTask={hasPermission(membership, 'ver-rotina')}
      taskReadOnly={!canEditCircleData(membership, circle, 'editar-rotina')}
      nearestTask={nearestTask}
      nearestTaskCircleName={circles.find((c) => c.id === circle?.id)?.name}
      nearestTaskDone={nearestTaskDone}
      taskLoading={taskLoading}
      familyMembers={members.filter(isAssignable).map((m) => toFamilyMember(m, membership))}
      onToggleTaskDone={toggleDone}
      onRescheduleTask={reschedule}
      onAssignTask={assign}
      onChangeTaskCategory={changeCategory}
      onDeleteTask={remove}
      topInset={insets.top}
      bottomInset={insets.bottom}
      emergencyMissing={!emergency.loading && emergency.contacts.length === 0}
      onCreateEmergencyContact={emergency.create}
      emergencyContact={emergency.contacts[0] ?? null}
      connectionError={circleLoadError}
      onRetry={retryCircle}
      // Entrada de Documentos (Firebase Storage) oculta por ora: o Storage não
      // foi ativado no console e o plano de uso dos documentos ainda vai amadurecer.
      // Para reativar, descomente a linha abaixo (a tela/rota/service já existem).
      // onOpenDocuments={() => router.push('/documents')}
    />
  )
}