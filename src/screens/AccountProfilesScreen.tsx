import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native'

import { AccountSubHeader } from '@/components/AccountSubHeader'
import type { AccountRole } from '@/components/types'
import { canDeactivate, roleInUse } from '@/services/profiles'
import { toneStyle, useColors, type Tone } from '@/theme/theme-context'

const PROFILES: {
  role: AccountRole
  title: string
  description: string
  icon: keyof typeof MaterialIcons.glyphMap
}[] = [
  {
    role: 'family',
    title: 'Família',
    description: 'Cuidar de alguém: criar o círculo de cuidado da pessoa ou entrar por convite.',
    icon: 'family-restroom',
  },
  {
    role: 'elder',
    title: 'Idoso',
    description: 'Ter o seu próprio círculo de cuidado, como a pessoa assistida.',
    icon: 'accessibility-new',
  },
]

type Badge = { label: string; tone: Tone }
const BADGES: Record<'inUse' | 'active' | 'off', Badge> = {
  inUse: { label: 'Em uso', tone: 'successStrong' },
  active: { label: 'Ativo', tone: 'success' },
  off: { label: 'Desativado', tone: 'muted' },
}

/**
 * "Meus perfis": the account's profiles. Each one can be picked as the one in use, switched off and
 * switched back on; the ones the account does not have yet can be added. At least one stays on.
 * A switched-off profile cannot create or join circles; its circles and data are kept.
 */
export function AccountProfilesScreen({
  roles,
  inactiveRoles,
  activeRole,
  topInset = 0,
  onAddProfile,
  onSelect,
  onSetActive,
  onBack,
}: {
  roles: AccountRole[]
  inactiveRoles: AccountRole[]
  activeRole?: AccountRole
  topInset?: number
  /** All of these reject with a user-facing PT message. */
  onAddProfile: (role: AccountRole) => Promise<void>
  onSelect: (role: AccountRole) => Promise<void>
  onSetActive: (role: AccountRole, active: boolean) => Promise<void>
  onBack: () => void
}) {
  const colors = useColors()
  const [busy, setBusy] = useState<string | null>(null)
  // The profile whose "Desativar" was tapped once and waits for the second tap.
  const [confirming, setConfirming] = useState<AccountRole | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | undefined>(undefined)

  const inUse = roleInUse(roles, inactiveRoles, activeRole)

  async function run(key: string, action: () => Promise<void>, success: string) {
    if (busy) return
    setBusy(key)
    setMessage(undefined)
    setConfirming(null)
    try {
      await action()
      setMessage({ text: success, error: false })
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Não foi possível concluir.', error: true })
    } finally {
      setBusy(null)
    }
  }

  return (
    <View className="flex-1 bg-page">
      <ScrollView contentContainerStyle={{ paddingTop: topInset + 16, paddingHorizontal: 24, paddingBottom: 32 }}>
        <AccountSubHeader
          title="Meus perfis"
          description="Uma mesma conta pode ter mais de um perfil. Escolha o que está em uso, ou desative o que você não quer usar agora. Desativar impede criar ou entrar em círculos com esse perfil; seus círculos e dados continuam."
          onBack={onBack}
        />

        {PROFILES.map((p) => {
          const has = roles.includes(p.role)
          const off = has && inactiveRoles.includes(p.role)
          const badge = !has ? null : off ? BADGES.off : p.role === inUse ? BADGES.inUse : BADGES.active
          const canTurnOff = has && !off && canDeactivate(roles, inactiveRoles, p.role)
          return (
            <View
              key={p.role}
              className="rounded-3xl border bg-surface p-5 mb-3"
              style={{ borderColor: p.role === inUse ? colors.heading : colors.hairline, borderWidth: p.role === inUse ? 1.6 : 1 }}
            >
              <View className="flex-row items-center gap-3 mb-2">
                <View className="w-12 h-12 rounded-2xl items-center justify-center bg-primary/10">
                  <MaterialIcons name={p.icon} size={24} color={colors.heading} />
                </View>
                <Text className="flex-1 font-hanken-extrabold text-heading text-[17px]">{p.title}</Text>
                {badge ? (
                  <View className="px-3 py-1 rounded-full" style={{ backgroundColor: toneStyle(colors, badge.tone).bg }}>
                    <Text className="font-hanken-bold text-sm" style={{ color: toneStyle(colors, badge.tone).color }}>
                      {badge.label}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text className="font-hanken text-ink text-[15px] leading-[22px]">{p.description}</Text>

              {!has ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Adicionar o perfil ${p.title}`}
                  accessibilityState={{ busy: busy === `add:${p.role}`, disabled: !!busy }}
                  disabled={!!busy}
                  onPress={() => run(`add:${p.role}`, () => onAddProfile(p.role), `Perfil ${p.title} adicionado.`)}
                  className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl mt-4 bg-primary active:opacity-90"
                >
                  {busy === `add:${p.role}` ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : (
                    <MaterialIcons name="add" size={21} color={colors.onPrimary} />
                  )}
                  <Text className="font-hanken-bold text-base text-onPrimary">Adicionar perfil</Text>
                </Pressable>
              ) : (
                <View className="flex-row flex-wrap items-center gap-2 mt-4">
                  {!off && p.role !== inUse ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Usar o perfil ${p.title}`}
                      disabled={!!busy}
                      onPress={() => run(`use:${p.role}`, () => onSelect(p.role), `Agora você usa o perfil ${p.title}.`)}
                      className="min-h-[48px] px-5 flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-90"
                    >
                      <MaterialIcons name="check-circle-outline" size={19} color={colors.onPrimary} />
                      <Text className="font-hanken-bold text-sm text-onPrimary">Usar este perfil</Text>
                    </Pressable>
                  ) : null}

                  {off ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Ativar o perfil ${p.title}`}
                      disabled={!!busy}
                      onPress={() => run(`on:${p.role}`, () => onSetActive(p.role, true), `Perfil ${p.title} ativado.`)}
                      className="min-h-[48px] px-5 flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-90"
                    >
                      <MaterialIcons name="power-settings-new" size={19} color={colors.onPrimary} />
                      <Text className="font-hanken-bold text-sm text-onPrimary">Ativar</Text>
                    </Pressable>
                  ) : canTurnOff ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={confirming === p.role ? `Confirmar a desativação do perfil ${p.title}` : `Desativar o perfil ${p.title}`}
                      disabled={!!busy}
                      onPress={() =>
                        confirming === p.role
                          ? run(`off:${p.role}`, () => onSetActive(p.role, false), `Perfil ${p.title} desativado.`)
                          : setConfirming(p.role)
                      }
                      className="min-h-[48px] px-5 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-70"
                      style={{ backgroundColor: colors.dangerTint(0.08) }}
                    >
                      <MaterialIcons name="power-settings-new" size={19} color={colors.danger} />
                      <Text className="font-hanken-bold text-sm" style={{ color: colors.danger }}>
                        {confirming === p.role ? 'Toque de novo para confirmar' : 'Desativar'}
                      </Text>
                    </Pressable>
                  ) : (
                    <Text className="font-hanken text-muted text-[13px] flex-1">
                      É o único perfil ativo: para desativá-lo, ative o outro antes.
                    </Text>
                  )}
                </View>
              )}
            </View>
          )
        })}

        {message ? (
          <Text
            accessibilityRole={message.error ? 'alert' : undefined}
            accessibilityLiveRegion="polite"
            className="font-hanken-medium text-[15px] leading-[22px] text-center mt-2"
            style={{ color: message.error ? colors.terracottaDark : colors.success }}
          >
            {message.text}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  )
}
