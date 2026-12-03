import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from 'react-native'

import { ageFromBirthDate, formatBirthDate, formatPhone } from '@/services/person-data'

import { InviteModal } from './InviteModal'
import { MemberEditModal } from './MemberEditModal'
import { NotesBoard, type NotesBoardData } from './NotesBoard'
import { PersonDataModal } from './PersonDataModal'
import type { PersonFormData } from './PersonFields'
import {
  PERMISSION_LABELS,
  type CircleRole,
  type FamilyMember,
  type InviteSummary,
  type PermissionKey,
} from './types'

/** Everything the Família tab needs to manage the circle (present only for managers). */
export type FamilyManagement = {
  inviterName: string
  canInviteTitular: boolean
  /** The assisted person's account is already linked (a second titular can't be approved). */
  titularLinked: boolean
  grantable: PermissionKey[]
  pendingMembers: FamilyMember[]
  invites: InviteSummary[]
  /** All reject with a user-facing PT message. */
  onCreateInvite: (input: {
    role: CircleRole
    label?: string
    permissions: PermissionKey[]
  }) => Promise<{ code: string; expiresAt: Date }>
  onApprove: (memberId: string) => Promise<void>
  onReject: (memberId: string) => Promise<void>
  onRevokeInvite: (code: string) => Promise<void>
  onUpdateMember: (
    memberId: string,
    changes: { role: CircleRole; label: string | null; permissions: PermissionKey[] }
  ) => Promise<void>
  onRemoveMember: (memberId: string) => Promise<void>
}

/** The assisted person's data shown on the Família tab, and who may edit it. */
export type FamilyPersonInfo = {
  birthDate: string | null
  phone: string | null
  /** Medications in use, for the quick view; null when the viewer can't see health data. */
  medications?: { id: string; name: string; dose: string; times: string[] }[] | null
  /** A manager of an active circle: shows "Editar dados". */
  canEdit: boolean
  /** Rejects with a user-facing PT message. */
  onSave: (data: PersonFormData) => Promise<void>
}

/** What every member can do about their own participation. */
export type FamilySelf = {
  /** Digits, or null. */
  phone: string | null
  /** Formats digits for display ("(11) 91234-5678"). */
  formatPhone: (digits: string) => string
  /** Both reject with a user-facing PT message. */
  onSavePhone: (phone: string) => Promise<void>
  onLeave: () => Promise<void>
  /** Why leaving is not possible right now (titular, last manager, alone), if so. */
  leaveBlockedReason?: string
}

/** Ending the care of the assisted person: inactivate (reversible) or delete for good. */
export type FamilyLifecycle = {
  /** The assisted person's name: typed to confirm a permanent deletion. */
  subjectName: string
  inactive: boolean
  /** A manager of an active circle: may inactivate. Rejects with a user-facing PT message. */
  onInactivate?: () => Promise<void>
  /** Alone in the circle and allowed to delete it: may delete for good. Rejects like onInactivate. */
  onDelete?: () => Promise<void>
}

const normalizeName = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * "Encerrar o cuidado": two separate actions. Inactivating keeps every record (read-only, a manager
 * can reactivate); deleting for good erases them (LGPD) and asks to type the person's name.
 */
function LifecycleSection({ lifecycle }: { lifecycle: FamilyLifecycle }) {
  const [busy, setBusy] = useState<'inactivate' | 'delete' | null>(null)
  const [confirmInactivate, setConfirmInactivate] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)

  if (!lifecycle.onInactivate && !lifecycle.onDelete) return null

  const nameMatches = normalizeName(typed) === normalizeName(lifecycle.subjectName)

  async function run(kind: 'inactivate' | 'delete', action: () => Promise<void>) {
    if (busy) return
    setBusy(kind)
    setError(undefined)
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir.')
    } finally {
      setBusy(null)
      setConfirmInactivate(false)
    }
  }

  return (
    <View className="mt-4 rounded-3xl border border-hairline bg-white p-5">
      <Text accessibilityRole="header" className="font-hanken-bold text-navy text-lg mb-3">
        Encerrar o cuidado
      </Text>

      {lifecycle.onInactivate ? (
        <View>
          <Text className="font-hanken-bold text-ink text-base mb-1">Inativar o círculo</Text>
          <Text className="font-hanken text-ink text-[15px] leading-[22px]">
            Os dados de {lifecycle.subjectName} ficam guardados e o círculo passa a ser somente para leitura. Você
            pode reativar quando quiser.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={confirmInactivate ? 'Confirmar a inativação do círculo' : 'Inativar o círculo'}
            accessibilityState={{ busy: busy === 'inactivate', disabled: !!busy }}
            disabled={!!busy}
            onPress={() => {
              const inactivate = lifecycle.onInactivate
              if (!inactivate) return
              if (confirmInactivate) void run('inactivate', inactivate)
              else setConfirmInactivate(true)
            }}
            className="min-h-[56px] items-center justify-center rounded-2xl mt-3 px-4 active:opacity-70"
            style={{ backgroundColor: confirmInactivate ? '#11375C' : 'rgba(17,55,92,0.08)' }}
          >
            {busy === 'inactivate' ? (
              <ActivityIndicator size="small" color={confirmInactivate ? '#FFFFFF' : '#11375C'} />
            ) : (
              <Text
                className="font-hanken-bold text-base text-center"
                style={{ color: confirmInactivate ? '#FFFFFF' : '#11375C' }}
              >
                {confirmInactivate ? 'Toque de novo para inativar' : 'Inativar círculo'}
              </Text>
            )}
          </Pressable>
          {confirmInactivate && busy !== 'inactivate' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancelar, manter o círculo ativo"
              onPress={() => setConfirmInactivate(false)}
              className="min-h-[56px] items-center justify-center rounded-2xl mt-2 active:opacity-70"
              style={{ backgroundColor: 'rgba(17,55,92,0.06)' }}
            >
              <Text className="font-hanken-bold text-base text-navy">Cancelar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {lifecycle.onDelete ? (
        <View className={lifecycle.onInactivate ? 'mt-6 pt-5 border-t border-hairline' : ''}>
          <Text className="font-hanken-bold text-base mb-1" style={{ color: '#C0392B' }}>
            Excluir definitivamente
          </Text>
          <Text className="font-hanken text-ink text-[15px] leading-[22px]">
            Apaga <Text className="font-hanken-bold">para sempre</Text> o círculo e todas as tarefas, medicamentos e
            doses. Não dá para desfazer.
          </Text>

          {deleteOpen ? (
            <View>
              <Text className="font-hanken-medium text-navy text-[15px] leading-[22px] mt-4 mb-2">
                Para confirmar, digite o nome: <Text className="font-hanken-bold">{lifecycle.subjectName}</Text>
              </Text>
              <TextInput
                value={typed}
                onChangeText={setTyped}
                placeholder={lifecycle.subjectName}
                placeholderTextColor="#606E78"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={`Digite ${lifecycle.subjectName} para confirmar a exclusão`}
                className="min-h-[56px] rounded-2xl border-[1.6px] border-hairline bg-white px-4 font-hanken-medium text-[17px] text-ink"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Excluir para sempre"
                accessibilityState={{ busy: busy === 'delete', disabled: !nameMatches || !!busy }}
                disabled={!nameMatches || !!busy}
                onPress={() => {
                  const del = lifecycle.onDelete
                  if (del) void run('delete', del)
                }}
                className="min-h-[56px] items-center justify-center rounded-2xl mt-3 px-4 active:opacity-70"
                style={{ backgroundColor: nameMatches ? '#C0392B' : 'rgba(192,57,43,0.25)' }}
              >
                {busy === 'delete' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="font-hanken-bold text-base text-white">Excluir para sempre</Text>
                )}
              </Pressable>
              {busy !== 'delete' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar a exclusão"
                  onPress={() => {
                    setDeleteOpen(false)
                    setTyped('')
                  }}
                  className="min-h-[56px] items-center justify-center rounded-2xl mt-2 active:opacity-70"
                  style={{ backgroundColor: 'rgba(17,55,92,0.06)' }}
                >
                  <Text className="font-hanken-bold text-base text-navy">Cancelar</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Excluir o círculo definitivamente"
              onPress={() => setDeleteOpen(true)}
              className="min-h-[56px] items-center justify-center rounded-2xl mt-3 px-4 active:opacity-70"
              style={{ backgroundColor: 'rgba(192,57,43,0.08)' }}
            >
              <Text className="font-hanken-bold text-base" style={{ color: '#C0392B' }}>
                Excluir definitivamente
              </Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {error ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          className="font-hanken-medium text-terracottaDark text-[15px] leading-[22px] mt-4"
        >
          {error}
        </Text>
      ) : null}
    </View>
  )
}

/** "Você neste círculo": own phone and leaving. */
function SelfSection({ self }: { self: FamilySelf }) {
  const [phone, setPhone] = useState(self.phone ? self.formatPhone(self.phone) : '')
  const [busy, setBusy] = useState<'phone' | 'leave' | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | undefined>(undefined)

  async function run(kind: 'phone' | 'leave', action: () => Promise<void>, success?: string) {
    if (busy) return
    setBusy(kind)
    setMessage(undefined)
    try {
      await action()
      if (success) setMessage({ text: success, error: false })
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Não foi possível concluir.', error: true })
    } finally {
      setBusy(null)
    }
  }

  return (
    <View className="mt-4 rounded-3xl border border-hairline bg-white p-5">
      <Text accessibilityRole="header" className="font-hanken-bold text-navy text-lg mb-3">
        Você neste círculo
      </Text>
      <Text className="font-hanken-medium text-navy text-[15px] mb-2">Meu telefone</Text>
      <View className="flex-row items-center gap-2">
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="(11) 91234-5678"
          placeholderTextColor="#606E78"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          accessibilityLabel="Meu telefone, com DDD"
          className="flex-1 min-h-[56px] rounded-2xl border-[1.6px] border-hairline bg-white px-4 font-hanken-medium text-base text-ink"
        />
        <SmallAction
          label="Salvar"
          accessibilityLabel="Salvar meu telefone"
          tone="primary"
          busy={busy === 'phone'}
          onPress={() => run('phone', () => self.onSavePhone(phone), 'Telefone salvo.')}
        />
      </View>
      <Text className="font-hanken text-muted text-sm leading-5 mt-2">
        Necessário para ser contato de emergência. Só quem participa do círculo vê.
      </Text>

      {message ? (
        <Text
          accessibilityRole={message.error ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
          className="font-hanken-medium text-[15px] leading-[22px] mt-3"
          style={{ color: message.error ? '#B14D23' : '#307A34' }}
        >
          {message.text}
        </Text>
      ) : null}

      {self.leaveBlockedReason ? (
        <Text className="font-hanken text-muted text-sm leading-5 mt-5">{self.leaveBlockedReason}</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={confirmLeave ? 'Confirmar saída do círculo' : 'Sair do círculo'}
          accessibilityState={{ busy: busy === 'leave', disabled: !!busy }}
          disabled={!!busy}
          onPress={() => (confirmLeave ? run('leave', self.onLeave) : setConfirmLeave(true))}
          className="min-h-[56px] items-center justify-center rounded-2xl mt-5 px-4 active:opacity-70"
          style={{ backgroundColor: 'rgba(192,57,43,0.08)' }}
        >
          {busy === 'leave' ? (
            <ActivityIndicator size="small" color="#C0392B" />
          ) : (
            <Text className="font-hanken-bold text-base text-center" style={{ color: '#C0392B' }}>
              {confirmLeave ? 'Toque de novo para sair do círculo' : 'Sair do círculo'}
            </Text>
          )}
        </Pressable>
      )}
    </View>
  )
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="font-hanken-bold text-navy text-2xl mb-3 mt-2">
      {children}
    </Text>
  )
}

/** A pill action with its own busy state (48px tall, inside a 56px+ row). */
function SmallAction({
  label,
  accessibilityLabel,
  tone,
  busy,
  onPress,
}: {
  label: string
  accessibilityLabel: string
  tone: 'primary' | 'danger' | 'neutral'
  busy: boolean
  onPress: () => void
}) {
  const style = {
    primary: { bg: '#11375C', fg: '#FFFFFF' },
    danger: { bg: 'rgba(192,57,43,0.10)', fg: '#C0392B' },
    neutral: { bg: 'rgba(17,55,92,0.06)', fg: '#11375C' },
  }[tone]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      className="min-h-[48px] px-4 rounded-2xl items-center justify-center active:opacity-70"
      style={{ backgroundColor: style.bg }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={style.fg} />
      ) : (
        <Text className="font-hanken-bold text-[15px]" style={{ color: style.fg }}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

export function FamilyView({
  circleName,
  members,
  management,
  self,
  lifecycle,
  personInfo,
  notes,
}: {
  circleName: string
  members: FamilyMember[]
  /** Present when the viewer can manage members (convidar, aprovar). */
  management?: FamilyManagement
  self: FamilySelf
  lifecycle?: FamilyLifecycle
  personInfo?: FamilyPersonInfo
  /** The circle's mural de recados, shown under the person's card. */
  notes?: NotesBoardData
}) {
  const [personFormOpen, setPersonFormOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [editing, setEditing] = useState<FamilyMember | null>(null)
  // The row action in flight ("approve:<id>", "revoke:<code>"...), and the last action error.
  const [busy, setBusy] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | undefined>(undefined)

  async function run(key: string, action: () => Promise<void>) {
    if (busy) return
    setBusy(key)
    setActionError(undefined)
    try {
      await action()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Não foi possível concluir.')
    } finally {
      setBusy(null)
    }
  }

  // Contato de emergência aparece no topo (privacidade by design: o círculo é
  // ordenado por papel crítico primeiro).
  const ordered = [...members].sort(
    (a, b) =>
      Number(b.permissions.includes('emergencia')) -
      Number(a.permissions.includes('emergencia'))
  )

  // Everyone marked as an emergency contact. The viewer is included (shown as "Você"), and a contact
  // without a phone is still listed, so the circle always sees who it is.
  const emergencyContacts = members.filter((m) => m.permissions.includes('emergencia'))

  return (
    <View>
      {/* Contato de emergência: o primeiro bloco da aba, bem à vista, com ligação de um toque. */}
      <View
        className="rounded-2xl p-4 mb-4"
        style={{ backgroundColor: 'rgba(192,57,43,0.07)', borderWidth: 1.6, borderColor: '#C0392B' }}
      >
        <View className="flex-row items-center gap-2 mb-3">
          <MaterialIcons name="emergency" size={22} color="#C0392B" />
          <Text accessibilityRole="header" className="font-hanken-extrabold text-[17px]" style={{ color: '#A93226' }}>
            {emergencyContacts.length > 1 ? 'Contatos de emergência' : 'Contato de emergência'}
          </Text>
        </View>

        {emergencyContacts.length === 0 ? (
          <Text className="font-hanken text-ink text-[15px] leading-[22px]">
            Nenhum contato de emergência definido.
            {personInfo?.canEdit
              ? ' Escolha quem será em "Membros", tocando em Editar e marcando "Contato de emergência".'
              : ' Peça a quem gerencia o círculo para escolher.'}
          </Text>
        ) : (
          emergencyContacts.map((contact, index) => (
            <View
              key={contact.id}
              className={`flex-row items-center gap-3 ${index > 0 ? 'mt-3 pt-3' : ''}`}
              style={index > 0 ? { borderTopWidth: 1, borderTopColor: 'rgba(192,57,43,0.25)' } : undefined}
            >
              <View className="flex-1">
                <Text className="font-hanken-extrabold text-navy text-[18px]" numberOfLines={1}>
                  {contact.isSelf ? `${contact.name} (você)` : contact.name}
                </Text>
                <Text className="font-hanken text-muted text-[14px]" numberOfLines={1}>
                  {contact.role}
                </Text>
                {contact.phone ? (
                  <Text className="font-hanken-medium text-ink text-[15px]">{formatPhone(contact.phone)}</Text>
                ) : (
                  <Text className="font-hanken text-muted text-[14px]">Telefone não cadastrado</Text>
                )}
              </View>
              {contact.phone && !contact.isSelf ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Ligar para ${contact.name}, ${formatPhone(contact.phone)}`}
                  onPress={() => void Linking.openURL(`tel:${contact.phone}`)}
                  className="min-h-[56px] px-5 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-80"
                  style={{ backgroundColor: '#C0392B' }}
                >
                  <MaterialIcons name="call" size={22} color="#FFFFFF" />
                  <Text className="font-hanken-bold text-base text-white">Ligar</Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </View>

      {/* A pessoa assistida: nome, nascimento, telefone e "Editar dados" */}
      <View className="p-4 rounded-2xl mb-6" style={{ backgroundColor: 'rgba(17,55,92,0.05)' }}>
        <View className="flex-row items-center gap-3">
          <MaterialIcons name="diversity-3" size={24} color="#11375C" />
          <View className="flex-1">
            <Text className="font-hanken text-muted text-sm">Círculo de cuidado de</Text>
            <Text className="font-hanken-extrabold text-navy text-xl">{circleName}</Text>
          </View>
        </View>

        {personInfo?.birthDate ? (
          <View className="flex-row items-center gap-3 mt-3">
            <MaterialIcons name="cake" size={20} color="#606E78" />
            <Text className="flex-1 font-hanken text-ink text-base">
              {formatBirthDate(personInfo.birthDate)}
              {ageFromBirthDate(personInfo.birthDate) !== null ? ` · ${ageFromBirthDate(personInfo.birthDate)} anos` : ''}
            </Text>
          </View>
        ) : null}

        {personInfo?.phone ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ligar para ${circleName}, ${formatPhone(personInfo.phone)}`}
            onPress={() => void Linking.openURL(`tel:${personInfo.phone}`)}
            className="min-h-[48px] flex-row items-center gap-3 mt-1 active:opacity-70"
          >
            <MaterialIcons name="call" size={20} color="#606E78" />
            <Text className="flex-1 font-hanken text-ink text-base">{formatPhone(personInfo.phone)}</Text>
            <Text className="font-hanken-bold text-sm text-terracottaDark">Ligar</Text>
          </Pressable>
        ) : null}

        {/* Ficha rápida: medicamentos em uso, tudo à vista. */}
        {personInfo?.medications ? (
          <View className="mt-4">
            <Text className="font-hanken-bold text-navy text-base mb-2">Medicamentos em uso</Text>
            {personInfo.medications.length ? (
              personInfo.medications.map((med) => (
                <View key={med.id} className="flex-row items-center gap-3 mb-2">
                  <MaterialIcons name="medication" size={20} color="#DD7C54" />
                  <Text className="flex-1 font-hanken text-ink text-[15px] leading-[22px]">
                    <Text className="font-hanken-bold">{med.name}</Text>
                    {med.dose ? ` · ${med.dose}` : ''}
                    {med.times.length ? ` · ${med.times.join(', ')}` : ''}
                  </Text>
                </View>
              ))
            ) : (
              <Text className="font-hanken text-muted text-[15px]">Nenhum medicamento cadastrado.</Text>
            )}
          </View>
        ) : null}

        {personInfo && !personInfo.birthDate && !personInfo.phone ? (
          <Text className="font-hanken text-muted text-[15px] leading-[22px] mt-3">
            Data de nascimento e telefone ainda não cadastrados.
          </Text>
        ) : null}

        {personInfo?.canEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Editar os dados de ${circleName}`}
            onPress={() => setPersonFormOpen(true)}
            className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl mt-4 bg-navy active:opacity-90"
          >
            <MaterialIcons name="edit" size={20} color="#FFFFFF" />
            <Text className="font-hanken-bold text-base text-white">Editar dados</Text>
          </Pressable>
        ) : null}
      </View>

      {personFormOpen && personInfo ? (
        <PersonDataModal
          person={{ name: circleName, birthDate: personInfo.birthDate, phone: personInfo.phone }}
          onSave={personInfo.onSave}
          onClose={() => setPersonFormOpen(false)}
        />
      ) : null}

      {notes ? <NotesBoard {...notes} /> : null}

      {management ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Convidar pessoa para o círculo de cuidado"
          onPress={() => setInviteOpen(true)}
          className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl border border-dashed mb-6 active:opacity-70"
          style={{ borderColor: '#11375C', backgroundColor: 'rgba(17,55,92,0.04)' }}
        >
          <MaterialIcons name="person-add" size={21} color="#11375C" />
          <Text className="font-hanken-bold text-base" style={{ color: '#11375C' }}>
            Convidar para o círculo
          </Text>
        </Pressable>
      ) : null}

      {actionError ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          className="font-hanken-medium text-terracottaDark text-[15px] leading-[22px] mb-4"
        >
          {actionError}
        </Text>
      ) : null}

      {/* Aguardando aprovação */}
      {management && management.pendingMembers.length ? (
        <View className="mb-4">
          <SectionTitle>Aguardando aprovação</SectionTitle>
          {management.pendingMembers.map((member) => (
            <View key={member.id} className="rounded-3xl border bg-white p-5 mb-3" style={{ borderColor: '#DD7C54' }}>
              <Text className="font-hanken-extrabold text-navy text-[17px]">{member.name}</Text>
              <Text className="font-hanken text-muted text-[15px] mb-4">{member.role}</Text>
              {member.circleRole === 'titular' ? (
                <Text className="font-hanken text-ink text-[15px] leading-[22px] mb-4">
                  {management.titularLinked
                    ? 'A pessoa assistida já tem uma conta vinculada. Recuse este pedido.'
                    : 'Ao aprovar, esta conta passa a ser a pessoa assistida: terá acesso a tudo e não poderá ser removida do círculo.'}
                </Text>
              ) : null}
              <View className="flex-row gap-2">
                {member.circleRole === 'titular' && management.titularLinked ? null : (
                  <View className="flex-1">
                    <SmallAction
                      label="Aprovar"
                      accessibilityLabel={`Aprovar a entrada de ${member.name}`}
                      tone="primary"
                      busy={busy === `approve:${member.id}`}
                      onPress={() => run(`approve:${member.id}`, () => management.onApprove(member.id))}
                    />
                  </View>
                )}
                <View className="flex-1">
                  <SmallAction
                    label="Recusar"
                    accessibilityLabel={`Recusar a entrada de ${member.name}`}
                    tone="danger"
                    busy={busy === `reject:${member.id}`}
                    onPress={() => run(`reject:${member.id}`, () => management.onReject(member.id))}
                  />
                </View>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {management ? <SectionTitle>Membros</SectionTitle> : null}
      {ordered.map((member) => {
        const isEmergency = member.permissions.includes('emergencia')

        return (
          <View
            key={member.id}
            className="rounded-3xl border bg-white p-5 mb-4"
            style={{ borderColor: isEmergency ? '#C0392B' : '#E4DCD3' }}
          >
            <View className="flex-row items-center gap-3.5 mb-3">
              <View
                className="w-12 h-12 rounded-full items-center justify-center"
                style={{ backgroundColor: isEmergency ? 'rgba(192,57,43,0.12)' : 'rgba(17,55,92,0.08)' }}
              >
                <Text
                  className="font-hanken-extrabold text-sm"
                  style={{ color: isEmergency ? '#C0392B' : '#11375C' }}
                >
                  {member.initials}
                </Text>
              </View>
              <View className="flex-1">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text className="font-hanken-extrabold text-navy text-[17px]">{member.name}</Text>
                  {member.isSelf ? (
                    <View className="px-2 py-0.5 rounded-full bg-navy/10">
                      <Text className="font-hanken-bold text-navy text-xs">Você</Text>
                    </View>
                  ) : null}
                  {isEmergency ? <MaterialIcons name="emergency" size={18} color="#C0392B" /> : null}
                </View>
                <Text className="font-hanken text-muted text-[15px]">{member.role}</Text>
              </View>
              {management && member.editable ? (
                <SmallAction
                  label="Editar"
                  accessibilityLabel={`Editar ${member.name}`}
                  tone="neutral"
                  busy={false}
                  onPress={() => setEditing(member)}
                />
              ) : null}
            </View>

            {/* Contato de emergência: telefone + ligar */}
            {isEmergency && member.phone && !member.isSelf ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ligar para ${member.name}, ${self.formatPhone(member.phone)}`}
                onPress={() => void Linking.openURL(`tel:${member.phone}`)}
                className="min-h-[56px] flex-row items-center gap-3 rounded-2xl px-4 mb-3 active:opacity-70"
                style={{ backgroundColor: 'rgba(192,57,43,0.08)' }}
              >
                <MaterialIcons name="call" size={22} color="#C0392B" />
                <Text className="flex-1 font-hanken-bold text-base" style={{ color: '#C0392B' }}>
                  Ligar · {self.formatPhone(member.phone)}
                </Text>
              </Pressable>
            ) : null}

            {/* Último acesso */}
            <View className="flex-row items-center gap-1.5 mb-3">
              <MaterialIcons name="history" size={16} color="#606E78" />
              <Text className="font-hanken text-muted text-sm">Último acesso: {member.lastAccess}</Text>
            </View>

            {/* Permissões ativas */}
            <View className="flex-row flex-wrap gap-2">
              {member.permissions.map((permission) => (
                <View
                  key={permission}
                  className="px-2.5 py-1 rounded-full"
                  style={{
                    backgroundColor:
                      permission === 'emergencia' ? 'rgba(192,57,43,0.12)' : 'rgba(17,55,92,0.08)',
                  }}
                >
                  <Text
                    className="font-hanken-bold text-xs"
                    style={{ color: permission === 'emergencia' ? '#C0392B' : '#11375C' }}
                  >
                    {PERMISSION_LABELS[permission]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )
      })}

      {/* Convites enviados */}
      {management && management.invites.length ? (
        <View className="mt-2">
          <SectionTitle>Convites enviados</SectionTitle>
          {management.invites.map((invite) => (
            <View
              key={invite.code}
              className="min-h-[56px] flex-row items-center gap-3 rounded-2xl border border-hairline bg-white px-4 py-3 mb-3"
            >
              <View className="flex-1">
                <Text selectable className="font-hanken-bold text-navy text-base tracking-wider">
                  {invite.code}
                </Text>
                <Text className="font-hanken text-muted text-sm">
                  {invite.roleLabel} · válido até {invite.expiresLabel}
                </Text>
              </View>
              <SmallAction
                label="Cancelar"
                accessibilityLabel={`Cancelar o convite ${invite.code}`}
                tone="neutral"
                busy={busy === `revoke:${invite.code}`}
                onPress={() => run(`revoke:${invite.code}`, () => management.onRevokeInvite(invite.code))}
              />
            </View>
          ))}
        </View>
      ) : null}

      <SelfSection self={self} />
      {lifecycle ? <LifecycleSection lifecycle={lifecycle} /> : null}

      {editing && management ? (
        <MemberEditModal
          member={editing}
          grantable={management.grantable}
          onSave={(changes) => management.onUpdateMember(editing.id, changes)}
          onRemove={() => management.onRemoveMember(editing.id)}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {inviteOpen && management ? (
        <InviteModal
          circleName={circleName}
          inviterName={management.inviterName}
          canInviteTitular={management.canInviteTitular}
          grantable={management.grantable}
          onCreate={management.onCreateInvite}
          onClose={() => setInviteOpen(false)}
        />
      ) : null}
    </View>
  )
}
