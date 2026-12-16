import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CIRCLE_ROLE_LABELS, type PermissionKey } from '@/components/care/types'
import { DocumentsSection } from '@/components/care/DocumentsSection'
import { useDocuments } from '@/hooks/useDocuments'
import { useHealthCards } from '@/hooks/useHealthCards'
import { useMedications } from '@/hooks/useMedications'
import { useNow } from '@/hooks/useNow'
import { CareScreen } from '@/screens/CareScreen'
import { weekDays } from '@/services/week'
import { weekTaskSummary } from '@/services/week-summary'
import { CircleSetupScreen, type CircleSetupMode, type InvitePreview } from '@/screens/CircleSetupScreen'
import {
  canEditCircleData,
  canDissolve,
  canLeave,
  canManage,
  circleErrorMessage,
  hasPermission,
  isAssignable,
} from '@/services/circle-rules'
import type { InviteDoc } from '@/services/firebase/types'
import { useAccount } from '@/state/account-context'
import { useCareTasks } from '@/state/care-tasks-context'
import { toFamilyMember, useCircle } from '@/state/circle-context'

const pad = (n: number) => String(n).padStart(2, '0')
const shortDay = (date: Date) => `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`

/** Run a circle action and turn any failure into an Error carrying the PT message for the screen. */
function inPortuguese<A extends unknown[], R>(label: string, action: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    try {
      return await action(...args)
    } catch (e) {
      console.warn(`${label} failed`, e)
      throw new Error(circleErrorMessage(e))
    }
  }
}

function roleLabelOf(invite: { role: InviteDoc['role']; label: string | null }) {
  const role = CIRCLE_ROLE_LABELS[invite.role]
  return invite.label ? `${role} — ${invite.label}` : role
}

function toInvitePreview(invite: InviteDoc): InvitePreview {
  const has = (p: PermissionKey) => invite.permissions.includes(p)
  return {
    code: invite.code,
    circleName: invite.circleName,
    invitedByName: invite.createdByName,
    roleLabel: roleLabelOf(invite).toLowerCase(),
    canSee: [has('ver-rotina') && 'a rotina', has('ver-saude') && 'a saúde', has('ver-documentos') && 'os documentos (prontuário)'].filter(Boolean) as string[],
    canEdit: [has('editar-rotina') && 'a rotina', has('editar-saude') && 'a saúde', has('editar-documentos') && 'os documentos'].filter(Boolean) as string[],
    canManage: has('gerenciar-membros'),
    expiresLabel: shortDay(invite.expiresAt.toDate()),
    isTitular: invite.role === 'titular',
  }
}

function leaveBlockedReason(code: ReturnType<typeof canLeave>): string | undefined {
  if (code === 'circle/not-allowed') return 'Como pessoa assistida, você é o centro do círculo e não pode sair dele.'
  if (code === 'circle/last-manager') return circleErrorMessage({ code })
  return undefined
}

export default function Care() {
  const insets = useSafeAreaInsets()
  const { account } = useAccount()
  const {
    tasks,
    doneIds,
    tasksLoading,
    create,
    complete,
    uncomplete,
    rescheduleTime,
    assignTo,
    changeCategory,
    remove,
  } = useCareTasks()
  const {
    circleLoading,
    circleLoadError,
    retryCircle,
    circles,
    activeCircleId,
    selectCircle,
    addingCircle,
    canAddCircle,
    startAddingCircle,
    cancelAddingCircle,
    canCreateForSelf,
    canCreateForOther,
    activeRole,
    circle,
    person,
    updatePerson,
    circleInactive,
    inactivateCircle,
    reactivateCircle,
    membership,
    members,
    createCircle,
    invites,
    createInvite,
    revokeInvite,
    approveMember,
    removeMember,
    updateMember,
    leaveCircle,
    dissolveCircle,
    lookupInvite,
    acceptInvite,
    cancelPending,
  } = useCircle()
  const meds = useMedications(
    !circleLoading && circle && hasPermission(membership, 'ver-saude') ? circle.id : undefined
  )

  const healthCards = useHealthCards(
    !circleLoading && circle && hasPermission(membership, 'ver-saude') ? circle.id : undefined
  )

  // Prontuário: só quem tem `ver-documentos` lê (a regra do Firestore e a do Storage conferem de novo).
  const documents = useDocuments(
    !circleLoading && circle && hasPermission(membership, 'ver-documentos') ? circle.id : undefined,
    account?.uid
  )

  // The week's task numbers, kept true to the clock (a task turns "perdida" when its time passes).
  const now = useNow()
  const weekSummary = weekTaskSummary(
    tasks,
    doneIds,
    new Set(tasks.filter((t) => t.awaiting).map((t) => t.id)),
    weekDays(now).map((d) => d.key),
    now
  )

  const circleSwitcher = {
    circles,
    activeCircleId,
    onSelect: selectCircle,
    onAdd: canAddCircle ? startAddingCircle : undefined,
  }

  // Routine/health/family only open for an active member of a circle.
  if (circleLoading || !circle || membership?.status !== 'ativo') {
    const mode: CircleSetupMode = circleLoadError
      ? 'error'
      : circleLoading
        ? 'loading'
        : membership?.status === 'pendente'
          ? 'pending'
          : 'create'
    return (
      <CircleSetupScreen
        mode={mode}
        onRetry={retryCircle}
        canCreateForSelf={canCreateForSelf}
        canCreateForOther={canCreateForOther}
        preferSelf={activeRole === 'elder'}
        onCancelAdding={addingCircle && circles.length > 0 ? cancelAddingCircle : undefined}
        circleSwitcher={addingCircle ? undefined : circleSwitcher}
        circleName={circle?.subject.name}
        onCreate={inPortuguese('createCircle', createCircle)}
        onLookupInvite={inPortuguese('lookupInvite', async (code: string) => toInvitePreview(await lookupInvite(code)))}
        onAcceptInvite={inPortuguese('acceptInvite', acceptInvite)}
        // The titular can never leave, not even while pending.
        onCancelPending={membership?.role === 'titular' ? undefined : inPortuguese('cancelPending', cancelPending)}
        topInset={insets.top}
        bottomInset={insets.bottom}
      />
    )
  }

  return (
    <CareScreen
      topInset={insets.top}
      bottomInset={insets.bottom}
      tasks={tasks}
      doneIds={doneIds}
      tasksLoading={tasksLoading}
      medications={meds.medications}
      medsAdherence={meds.medsAdherence}
      medicationsLoading={meds.medicationsLoading}
      medicationsError={meds.medicationsError}
      healthCards={healthCards.cards}
      healthCardsLoading={healthCards.loading}
      healthCardsError={healthCards.error}
      onCreateHealthCard={healthCards.create}
      onUpdateHealthCard={healthCards.update}
      onDeleteHealthCard={healthCards.remove}
      weekSummary={weekSummary}
      documentsSlot={
        <DocumentsSection
          documents={documents.documents}
          loading={documents.loading}
          error={documents.error}
          canEdit={canEditCircleData(membership, circle, 'editar-documentos')}
          onUpload={documents.upload}
          onUpdate={documents.update}
          onRemove={documents.remove}
        />
      }
      // Responsible-person options: active members who can see the routine.
      familyMembers={members.filter(isAssignable).map((m) => toFamilyMember(m, membership))}
      circleSwitcher={circleSwitcher}
      access={{
        canSeeRoutine: hasPermission(membership, 'ver-rotina'),
        // An inactive circle is read-only for everyone.
        canEditRoutine: canEditCircleData(membership, circle, 'editar-rotina'),
        canSeeHealth: hasPermission(membership, 'ver-saude'),
        canEditHealth: canEditCircleData(membership, circle, 'editar-saude'),
        canSeeDocuments: hasPermission(membership, 'ver-documentos'),
      }}
      circleStatus={{
        inactive: circleInactive,
        sinceLabel: circle.inactivatedAt ? shortDay(circle.inactivatedAt.toDate()) : undefined,
        onReactivate: canManage(membership) ? inPortuguese('reactivateCircle', reactivateCircle) : undefined,
      }}
      personInfo={{
        birthDate: person?.birthDate ?? null,
        phone: person?.phone ?? null,
        medications: hasPermission(membership, 'ver-saude')
          ? meds.medications.map((m) => ({ id: m.id, name: m.name, dose: m.dose, times: m.times }))
          : null,
        // Only a manager of an active circle edits the person's data.
        canEdit: canManage(membership) && !circleInactive,
        onSave: inPortuguese('updatePerson', updatePerson),
      }}
      familyLifecycle={{
        subjectName: circle.subject.name,
        inactive: circleInactive,
        onInactivate:
          canManage(membership) && !circleInactive ? inPortuguese('inactivateCircle', inactivateCircle) : undefined,
        // Deleting for good stays available, apart from inactivating (LGPD: erasure on request).
        onDelete: canDissolve(membership, members, circle) ? inPortuguese('dissolveCircle', dissolveCircle) : undefined,
      }}
      circleName={circle.subject.name}
      circleMembers={members.filter((m) => m.status === 'ativo').map((m) => toFamilyMember(m, membership))}
      familySelf={{
        onLeave: inPortuguese('leaveCircle', leaveCircle),
        leaveBlockedReason: canDissolve(membership, members, circle)
          ? 'Você é a única pessoa neste círculo. Para encerrar, inative ou exclua o círculo em "Encerrar o cuidado".'
          : leaveBlockedReason(canLeave(membership, members)),
      }}
      familyManagement={
        // Inviting, approving and editing members are refused on an inactive circle.
        canManage(membership) && !circleInactive
          ? {
              inviterName: membership.name,
              // One titular only: not once linked, nor while a titular invite or request is open.
              canInviteTitular:
                circle.subject.uid === null &&
                !members.some((m) => m.role === 'titular') &&
                !invites.some((i) => i.role === 'titular'),
              titularLinked: circle.subject.uid !== null,
              grantable: membership.permissions,
              pendingMembers: members.filter((m) => m.status === 'pendente').map((m) => toFamilyMember(m, membership)),
              invites: invites.map((i) => ({
                code: i.code,
                roleLabel: roleLabelOf(i),
                expiresLabel: shortDay(i.expiresAt.toDate()),
              })),
              onCreateInvite: inPortuguese('createInvite', async (input) => {
                const invite = await createInvite(input)
                return { code: invite.code, expiresAt: invite.expiresAt.toDate() }
              }),
              onApprove: inPortuguese('approveMember', approveMember),
              onReject: inPortuguese('removeMember', removeMember),
              onRemoveMember: inPortuguese('removeMember', removeMember),
              onUpdateMember: inPortuguese('updateMember', updateMember),
              onRevokeInvite: inPortuguese('revokeInvite', revokeInvite),
            }
          : undefined
      }
      onToggleDone={(taskId, isDone) => {
        if (isDone) uncomplete(taskId)
        else complete(taskId)
      }}
      onReschedule={rescheduleTime}
      onAssign={assignTo}
      onChangeTaskCategory={changeCategory}
      onDeleteTask={remove}
      onCreateTask={(input) => create(input, account?.name ?? '')}
      onRecordDose={meds.recordDose}
      onUndoDose={meds.undoDose}
      loadDoseHistory={meds.loadDoseHistory}
      onCreateMedication={meds.create}
      onUpdateMedication={meds.update}
      onDeleteMedication={meds.remove}
    />
  )
}
