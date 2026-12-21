import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState, type ReactNode } from 'react'
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from 'react-native'

import { ageFromBirthDate, formatBirthDate, formatPhone } from '@/services/person-data'

import { InviteModal } from './InviteModal'
import { MemberEditModal } from './MemberEditModal'
import { PersonDataModal } from './PersonDataModal'
import type { PersonFormData } from './PersonFields'
import {
  PERMISSION_LABELS,
  type CircleRole,
  type FamilyMember,
  type InviteSummary,
  type PermissionKey,
} from './types'
import { softEdge } from './TaskPickers'
import { useColors, useTheme } from '@/theme/theme-context'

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
  /** Rejects with a user-facing PT message. */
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
  const colors = useColors()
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
    <Card>
      <Text accessibilityRole="header" className="font-hanken-bold text-heading text-lg mb-3">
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
            style={{ backgroundColor: confirmInactivate ? colors.heading : colors.tint(0.08) }}
          >
            {busy === 'inactivate' ? (
              <ActivityIndicator size="small" color={confirmInactivate ? colors.onPrimary : colors.heading} />
            ) : (
              <Text
                className="font-hanken-bold text-base text-center"
                style={{ color: confirmInactivate ? colors.onPrimary : colors.heading }}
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
              className="min-h-[56px] items-center justify-center rounded-2xl mt-2 bg-terracotta active:opacity-80"
            >
              <Text className="font-hanken-bold text-base text-onPrimary">Cancelar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {lifecycle.onDelete ? (
        <View className={lifecycle.onInactivate ? 'mt-6 pt-5 border-t border-hairline' : ''}>
          <Text className="font-hanken-bold text-base mb-1" style={{ color: colors.danger }}>
            Excluir definitivamente
          </Text>
          <Text className="font-hanken text-ink text-[15px] leading-[22px]">
            Apaga <Text className="font-hanken-bold">para sempre</Text> o círculo e todas as tarefas, medicamentos e
            doses. Não dá para desfazer.
          </Text>

          {deleteOpen ? (
            <View>
              <Text className="font-hanken-medium text-heading text-[15px] leading-[22px] mt-4 mb-2">
                Para confirmar, digite o nome: <Text className="font-hanken-bold">{lifecycle.subjectName}</Text>
              </Text>
              <TextInput
                value={typed}
                onChangeText={setTyped}
                placeholder={lifecycle.subjectName}
                placeholderTextColor={colors.placeholder}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={`Digite ${lifecycle.subjectName} para confirmar a exclusão`}
                className="min-h-[56px] rounded-2xl border-[1.6px] border-hairline bg-field px-4 font-hanken-medium text-[17px] text-ink"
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
                style={{ backgroundColor: nameMatches ? colors.danger : colors.dangerTint(0.25) }}
              >
                {busy === 'delete' ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Text className="font-hanken-bold text-base text-onPrimary">Excluir para sempre</Text>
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
                  className="min-h-[56px] items-center justify-center rounded-2xl mt-2 bg-terracotta active:opacity-80"
                >
                  <Text className="font-hanken-bold text-base text-onPrimary">Cancelar</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Excluir o círculo definitivamente"
              onPress={() => setDeleteOpen(true)}
              className="min-h-[56px] items-center justify-center rounded-2xl mt-3 px-4 active:opacity-70"
              style={{ backgroundColor: colors.dangerTint(0.08) }}
            >
              <Text className="font-hanken-bold text-base" style={{ color: colors.danger }}>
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
    </Card>
  )
}

/** "Você neste círculo": leaving it. */
function SelfSection({ self }: { self: FamilySelf }) {
  const colors = useColors()
  const [busy, setBusy] = useState<'leave' | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | undefined>(undefined)

  async function run(kind: 'leave', action: () => Promise<void>, success?: string) {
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
    <Card>
      <Text accessibilityRole="header" className="font-hanken-bold text-heading text-lg mb-3">
        Você neste círculo
      </Text>
      {message ? (
        <Text
          accessibilityRole={message.error ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
          className="font-hanken-medium text-[15px] leading-[22px] mt-3"
          style={{ color: message.error ? colors.terracottaDark : colors.success }}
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
          style={{ backgroundColor: colors.dangerTint(0.08) }}
        >
          {busy === 'leave' ? (
            <ActivityIndicator size="small" color={colors.danger} />
          ) : (
            <Text className="font-hanken-bold text-base text-center" style={{ color: colors.danger }}>
              {confirmLeave ? 'Toque de novo para sair do círculo' : 'Sair do círculo'}
            </Text>
          )}
        </Pressable>
      )}
    </Card>
  )
}

/**
 * O cartão padrão da aba Família: mesmo raio, respiro, fundo e borda em todos (pessoa assistida, pedidos,
 * membros, convites, "Você neste círculo", encerramento), no estilo das pills de categoria. Não crie
 * cartões soltos nesta tela: use este, para a aparência não divergir.
 */
function Card({ children }: { children: ReactNode }) {
  const colors = useColors()
  const { contrast } = useTheme()
  return (
    <View
      className="rounded-3xl p-5 mb-4"
      style={{ backgroundColor: colors.tint(0.06), borderWidth: 1.4, borderColor: softEdge(colors, contrast) }}
    >
      {children}
    </View>
  )
}

/** Fundo e borda das peças pequenas dentro de um cartão (avatar, selo, permissão): destacam-se do fundo dele. */
function useInnerStyle() {
  const colors = useColors()
  const { contrast } = useTheme()
  return { backgroundColor: colors.surface, borderWidth: 1.2, borderColor: softEdge(colors, contrast) } as const
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="font-hanken-bold text-heading text-2xl mb-3 mt-2">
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
  const colors = useColors()
  const style = {
    primary: { bg: colors.heading, fg: colors.onPrimary },
    danger: { bg: colors.dangerTint(0.10), fg: colors.danger },
    neutral: { bg: colors.surface, fg: colors.heading },
  }[tone]
  const inner = useInnerStyle()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      className="min-h-[48px] px-4 rounded-2xl items-center justify-center active:opacity-70"
      style={tone === 'neutral' ? inner : { backgroundColor: style.bg }}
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
  inviteRequest,
}: {
  circleName: string
  members: FamilyMember[]
  /** Present when the viewer can manage members (convidar, aprovar). */
  management?: FamilyManagement
  self: FamilySelf
  lifecycle?: FamilyLifecycle
  personInfo?: FamilyPersonInfo
  /** Muda a cada pedido da busca para abrir o convite (só vale com `management`). */
  inviteRequest?: number
  /** The circle's mural de recados, shown under the person's card. */
}) {
  const colors = useColors()
  const [personFormOpen, setPersonFormOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  // Pedido da busca: abre o convite uma vez por pedido (o valor muda a cada busca).
  const [seenInviteRequest, setSeenInviteRequest] = useState<number | undefined>(undefined)
  if (inviteRequest !== seenInviteRequest) {
    setSeenInviteRequest(inviteRequest)
    if (inviteRequest !== undefined && management) setInviteOpen(true)
  }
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

  const ordered = members
  const inner = useInnerStyle()

  return (
    <View>
      {/* A pessoa assistida: nome, nascimento, telefone e "Editar dados" */}
      <Card>
        <View className="flex-row items-center gap-3">
          <MaterialIcons name="diversity-3" size={24} color={colors.heading} />
          <View className="flex-1">
            <Text className="font-hanken text-muted text-sm">Círculo de cuidado de</Text>
            <Text className="font-hanken-extrabold text-heading text-xl">{circleName}</Text>
          </View>
        </View>

        {personInfo?.birthDate ? (
          <View className="flex-row items-center gap-3 mt-3">
            <MaterialIcons name="cake" size={20} color={colors.muted} />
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
            <MaterialIcons name="call" size={20} color={colors.muted} />
            <Text className="flex-1 font-hanken text-ink text-base">{formatPhone(personInfo.phone)}</Text>
            <Text className="font-hanken-bold text-sm text-terracottaDark">Ligar</Text>
          </Pressable>
        ) : null}

        {/* Ficha rápida: medicamentos em uso, tudo à vista. */}
        {personInfo?.medications ? (
          <View className="mt-4">
            <Text className="font-hanken-bold text-heading text-base mb-2">Medicamentos em uso</Text>
            {personInfo.medications.length ? (
              personInfo.medications.map((med) => (
                <View key={med.id} className="flex-row items-center gap-3 mb-2">
                  <MaterialIcons name="medication" size={20} color={colors.terracotta} />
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
            className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl mt-4 bg-primary active:opacity-90"
          >
            <MaterialIcons name="edit" size={20} color={colors.onPrimary} />
            <Text className="font-hanken-bold text-base text-onPrimary">Editar dados</Text>
          </Pressable>
        ) : null}
      </Card>

      {personFormOpen && personInfo ? (
        <PersonDataModal
          person={{ name: circleName, birthDate: personInfo.birthDate, phone: personInfo.phone }}
          onSave={personInfo.onSave}
          onClose={() => setPersonFormOpen(false)}
        />
      ) : null}

      {management ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Convidar pessoa para o círculo de cuidado"
          onPress={() => setInviteOpen(true)}
          className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl border border-dashed mb-4 active:opacity-70"
          style={{ borderColor: colors.primary, backgroundColor: colors.tint(0.04) }}
        >
          <MaterialIcons name="person-add" size={21} color={colors.heading} />
          <Text className="font-hanken-bold text-base" style={{ color: colors.heading }}>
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
            <Card key={member.id}>
              <Text className="font-hanken-extrabold text-heading text-[17px]">{member.name}</Text>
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
            </Card>
          ))}
        </View>
      ) : null}

      {management ? <SectionTitle>Membros</SectionTitle> : null}
      {ordered.map((member) => {
        return (
          <Card key={member.id}>
            <View className="flex-row items-center gap-3.5 mb-3">
              <View className="w-12 h-12 rounded-full items-center justify-center" style={inner}>
                <Text
                  className="font-hanken-extrabold text-sm"
                  style={{ color: colors.heading }}
                >
                  {member.initials}
                </Text>
              </View>
              <View className="flex-1">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text className="font-hanken-extrabold text-heading text-[17px]">{member.name}</Text>
                  {member.isSelf ? (
                    <View className="px-2 py-0.5 rounded-full" style={inner}>
                      <Text className="font-hanken-bold text-heading text-xs">Você</Text>
                    </View>
                  ) : null}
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

            {/* Último acesso */}
            <View className="flex-row items-center gap-1.5 mb-3">
              <MaterialIcons name="history" size={16} color={colors.muted} />
              <Text className="font-hanken text-muted text-sm">Último acesso: {member.lastAccess}</Text>
            </View>

            {/* Permissões ativas */}
            <View className="flex-row flex-wrap gap-2">
              {member.permissions
                .filter((permission) => permission !== 'emergencia')
                .map((permission) => (
                <View key={permission} className="px-2.5 py-1 rounded-full" style={inner}>
                  <Text className="font-hanken-bold text-xs" style={{ color: colors.heading }}>
                    {PERMISSION_LABELS[permission]}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        )
      })}

      {/* Convites enviados */}
      {management && management.invites.length ? (
        <View className="mt-2">
          <SectionTitle>Convites enviados</SectionTitle>
          {management.invites.map((invite) => (
            <Card key={invite.code}>
              <View className="flex-row items-center gap-3">
              <View className="flex-1">
                <Text selectable className="font-hanken-bold text-heading text-base tracking-wider">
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
            </Card>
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
