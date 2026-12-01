import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native'

import { AccountSubHeader } from '@/components/AccountSubHeader'
import type { AccountRole } from '@/components/types'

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

/** "Meus perfis": the profiles of the account, and adding the ones it does not have yet. */
export function AccountProfilesScreen({
  roles,
  topInset = 0,
  onAddProfile,
  onBack,
}: {
  roles: AccountRole[]
  topInset?: number
  /** Rejects with a user-facing PT message. */
  onAddProfile: (role: AccountRole) => Promise<void>
  onBack: () => void
}) {
  const [busy, setBusy] = useState<AccountRole | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | undefined>(undefined)

  async function add(role: AccountRole, title: string) {
    if (busy) return
    setBusy(role)
    setMessage(undefined)
    try {
      await onAddProfile(role)
      setMessage({ text: `Perfil ${title} adicionado.`, error: false })
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Não foi possível adicionar o perfil.', error: true })
    } finally {
      setBusy(null)
    }
  }

  return (
    <View className="flex-1 bg-offwhite">
      <ScrollView contentContainerStyle={{ paddingTop: topInset + 16, paddingHorizontal: 24, paddingBottom: 32 }}>
        <AccountSubHeader
          title="Meus perfis"
          description="Uma mesma conta pode ter mais de um perfil. Por exemplo: ter o seu círculo como pessoa assistida e também cuidar de um familiar."
          onBack={onBack}
        />

        {PROFILES.map((p) => {
          const has = roles.includes(p.role)
          return (
            <View key={p.role} className="rounded-3xl border border-hairline bg-white p-5 mb-3">
              <View className="flex-row items-center gap-3 mb-2">
                <View className="w-12 h-12 rounded-2xl items-center justify-center bg-navy/10">
                  <MaterialIcons name={p.icon} size={24} color="#11375C" />
                </View>
                <Text className="flex-1 font-hanken-extrabold text-navy text-[17px]">{p.title}</Text>
                {has ? (
                  <View className="px-3 py-1 rounded-full" style={{ backgroundColor: 'rgba(56,142,60,0.12)' }}>
                    <Text className="font-hanken-bold text-sm" style={{ color: '#307A34' }}>
                      Ativo
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text className="font-hanken text-ink text-[15px] leading-[22px]">{p.description}</Text>
              {!has ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Adicionar o perfil ${p.title}`}
                  accessibilityState={{ busy: busy === p.role, disabled: !!busy }}
                  disabled={!!busy}
                  onPress={() => add(p.role, p.title)}
                  className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl mt-4 bg-navy active:opacity-90"
                >
                  {busy === p.role ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <MaterialIcons name="add" size={21} color="#FFFFFF" />
                  )}
                  <Text className="font-hanken-bold text-base text-white">Adicionar perfil</Text>
                </Pressable>
              ) : null}
            </View>
          )
        })}

        {message ? (
          <Text
            accessibilityRole={message.error ? 'alert' : undefined}
            accessibilityLiveRegion="polite"
            className="font-hanken-medium text-[15px] leading-[22px] text-center mt-2"
            style={{ color: message.error ? '#B14D23' : '#307A34' }}
          >
            {message.text}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  )
}
