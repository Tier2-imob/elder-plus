import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useNearestTask } from '@/hooks/useNearestTask'
import { ExploreScreen } from '@/screens/ExploreScreen'
import { canEditCircleData, hasPermission, isAssignable } from '@/services/circle-rules'
import { useAccount } from '@/state/account-context'
import { useEmergencyContacts } from '@/state/emergency-contacts-context'
import { toFamilyMember, useCircle } from '@/state/circle-context'
import type { SearchCapabilities, SearchEntry } from '@/services/search'
import { requestCare } from '@/state/care-request'
import { notifyEmergency } from '@/services/firebase/emergency-events'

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
  const router = useRouter()

  // Quais atalhos a busca pode mostrar: o que a pessoa pode usar no círculo ativo.
  const active = membership?.status === 'ativo'
  const searchCapabilities: SearchCapabilities = {
    hasCircle: !!circle && active,
    seeRoutine: hasPermission(membership, 'ver-rotina'),
    editRoutine: canEditCircleData(membership, circle, 'editar-rotina'),
    seeHealth: hasPermission(membership, 'ver-saude'),
    editHealth: canEditCircleData(membership, circle, 'editar-saude'),
    seeDocuments: hasPermission(membership, 'ver-documentos'),
    manageMembers: canEditCircleData(membership, circle, 'gerenciar-membros'),
  }

  function openSearchResult(entry: SearchEntry) {
    const target = entry.target
    if (target.kind === 'care') {
      requestCare(target)
      router.navigate('/care')
    } else if (target.kind === 'tab') {
      router.navigate(`/${target.key}` as never)
    } else {
      router.push(target.path)
    }
  }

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
      emergencyContacts={emergency.contacts}
      onEmergencyTrigger={() => {
        // Só o círculo em que a pessoa assistida é ela mesma: é o alerta de "o idoso acionou a emergência".
        if (!account || !circle || membership?.status !== 'ativo' || circle.status !== 'ativo') return
        if (circle.subject.uid !== account.uid) return
        notifyEmergency(circle.id, account.uid, account.name).catch((e) => console.warn('notifyEmergency failed', e))
      }}
      searchCapabilities={searchCapabilities}
      onSearchSelect={openSearchResult}
      connectionError={circleLoadError}
      onRetry={retryCircle}
    />
  )
}