import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, ScrollView, Switch, Text, View } from 'react-native'

import { Avatar } from '@/components/Avatar'
import type { AccountRole } from '@/components/types'
import { roleInUse } from '@/services/profiles'
import { useColors, useTheme } from '@/theme/theme-context'

const ROLE_LABELS: Record<AccountRole, string> = { elder: 'Idoso', family: 'Família' }

function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof MaterialIcons.glyphMap
  title: string
  subtitle: string
  onPress: () => void
}) {
  const colors = useColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      className="min-h-[72px] flex-row items-center gap-4 rounded-3xl border border-hairline bg-surface px-5 mb-3 active:opacity-70"
    >
      <View className="w-12 h-12 rounded-2xl items-center justify-center bg-primary/10">
        <MaterialIcons name={icon} size={24} color={colors.heading} />
      </View>
      <View className="flex-1">
        <Text className="font-hanken-extrabold text-heading text-[17px]">{title}</Text>
        <Text className="font-hanken text-muted text-[14px]" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <MaterialIcons name="chevron-right" size={24} color={colors.muted} />
    </Pressable>
  )
}

/** O interruptor do tema escuro de alto contraste (fica lembrado no aparelho). */
function ContrastRow() {
  const colors = useColors()
  const { contrast, setContrast } = useTheme()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Modo escuro de alto contraste"
      accessibilityState={{ checked: contrast }}
      onPress={() => setContrast(!contrast)}
      className="min-h-[72px] flex-row items-center gap-4 rounded-3xl border border-hairline bg-surface px-5 mb-3 active:opacity-70"
    >
      <View className="w-12 h-12 rounded-2xl items-center justify-center bg-primary/10">
        <MaterialIcons name="contrast" size={24} color={colors.heading} />
      </View>
      <View className="flex-1">
        <Text className="font-hanken-extrabold text-heading text-[17px]">Modo escuro de alto contraste</Text>
        <Text className="font-hanken text-muted text-[14px]">
          {contrast ? 'Ligado' : 'Desligado'} · fundo escuro e cores mais fortes
        </Text>
      </View>
      <Switch
        value={contrast}
        onValueChange={setContrast}
        trackColor={{ false: colors.faint, true: colors.primary }}
        thumbColor={contrast ? colors.onPrimary : colors.surface}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  )
}

/**
 * "Minha conta": the profile picture (a placeholder for now), the name, and buttons into the
 * account's settings (Meus perfis, Minhas categorias), plus sign out.
 */
export function AccountScreen({
  name,
  roles,
  inactiveRoles = [],
  activeRole,
  categoriesCount,
  emergencySubtitle,
  topInset = 0,
  onOpenProfiles,
  onOpenCategories,
  onOpenEmergency,
  onSignOut,
  onBack,
}: {
  name: string
  roles: AccountRole[]
  inactiveRoles?: AccountRole[]
  activeRole?: AccountRole
  categoriesCount: number
  /** "Nenhum cadastrado", the contact's name and phone, or how many. */
  emergencySubtitle: string
  topInset?: number
  onOpenProfiles: () => void
  onOpenCategories: () => void
  onOpenEmergency: () => void
  onSignOut: () => void
  onBack: () => void
}) {
  const colors = useColors()
  const inUse = roleInUse(roles, inactiveRoles, activeRole)
  const off = roles.filter((r) => inactiveRoles.includes(r))
  const profilesSubtitle = inUse
    ? `Em uso: ${ROLE_LABELS[inUse]}${off.length ? ` · ${off.map((r) => ROLE_LABELS[r]).join(', ')} desativado` : ''}`
    : 'Nenhum perfil'
  const categoriesSubtitle =
    categoriesCount === 0 ? 'Nenhuma criada' : `${categoriesCount} ${categoriesCount === 1 ? 'categoria' : 'categorias'}`

  return (
    <View className="flex-1 bg-page">
      <ScrollView contentContainerStyle={{ paddingTop: topInset + 16, paddingHorizontal: 24, paddingBottom: 32 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          onPress={onBack}
          className="w-14 h-14 rounded-full items-center justify-center bg-surface border border-hairline active:opacity-70"
        >
          <MaterialIcons name="arrow-back" size={22} color={colors.heading} />
        </Pressable>

        {/* Foto de perfil (placeholder) acima do título, centralizada */}
        <View className="items-center mt-2 mb-7">
          <Avatar size={112} />
          <Text
            accessibilityRole="header"
            className="font-hanken-extrabold text-heading text-[28px] leading-[34px] mt-5 text-center"
          >
            Minha conta
          </Text>
          <Text className="font-hanken text-muted text-[17px] mt-1 text-center">{name}</Text>
        </View>

        <SettingsRow icon="badge" title="Meus perfis" subtitle={profilesSubtitle} onPress={onOpenProfiles} />
        <SettingsRow
          icon="emergency"
          title="Contato de emergência"
          subtitle={emergencySubtitle}
          onPress={onOpenEmergency}
        />
        <SettingsRow
          icon="label"
          title="Minhas categorias"
          subtitle={categoriesSubtitle}
          onPress={onOpenCategories}
        />
        <ContrastRow />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sair da conta"
          onPress={onSignOut}
          className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl mt-6 active:opacity-70"
          style={{ backgroundColor: colors.tint(0.06) }}
        >
          <MaterialIcons name="logout" size={21} color={colors.heading} />
          <Text className="font-hanken-bold text-base text-heading">Sair da conta</Text>
        </Pressable>
      </ScrollView>
    </View>
  )
}
