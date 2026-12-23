import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, ScrollView, Text, View } from 'react-native'

import { AnimatedSwitch } from '@/components/AnimatedSwitch'
import { Avatar } from '@/components/Avatar'
import { softEdge } from '@/components/care/TaskPickers'
import type { AccountRole } from '@/components/types'
import { roleInUse } from '@/services/profiles'
import { useEmergencyTrigger } from '@/state/emergency-trigger'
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
  const { contrast } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      className="min-h-[72px] flex-row items-center gap-4 rounded-3xl bg-surface px-5 mb-3 active:opacity-70"
      style={{ borderWidth: 1.4, borderColor: softEdge(colors, contrast) }}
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
      className="min-h-[72px] flex-row items-center gap-4 rounded-3xl bg-surface px-5 mb-3 active:opacity-70"
      style={{ borderWidth: 1.4, borderColor: softEdge(colors, contrast) }}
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
      <AnimatedSwitch value={contrast} onValueChange={setContrast} decorative />
    </Pressable>
  )
}

/** O interruptor das animações do aplicativo (fica lembrado no aparelho). */
function AnimationsRow() {
  const colors = useColors()
  const { contrast, animations, setAnimations } = useTheme()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Animações"
      accessibilityState={{ checked: animations }}
      onPress={() => setAnimations(!animations)}
      className="min-h-[72px] flex-row items-center gap-4 rounded-3xl bg-surface px-5 mb-3 active:opacity-70"
      style={{ borderWidth: 1.4, borderColor: softEdge(colors, contrast) }}
    >
      <View className="w-12 h-12 rounded-2xl items-center justify-center bg-primary/10">
        <MaterialIcons name="animation" size={24} color={colors.heading} />
      </View>
      <View className="flex-1">
        <Text className="font-hanken-extrabold text-heading text-[17px]">Animações</Text>
        <Text className="font-hanken text-muted text-[14px]">
          {animations ? 'Ligadas' : 'Desligadas'} · transições entre telas, janelas e botões
        </Text>
      </View>
      <AnimatedSwitch value={animations} onValueChange={setAnimations} decorative />
    </Pressable>
  )
}

/** Como o botão de emergência liga: segurando (padrão) ou com dois toques rápidos. */
function EmergencyTriggerRow() {
  const colors = useColors()
  const { contrast } = useTheme()
  const { trigger, setTrigger } = useEmergencyTrigger()
  const double = trigger === 'double'
  const change = (on: boolean) => setTrigger(on ? 'double' : 'hold')
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Emergência com dois toques rápidos"
      accessibilityState={{ checked: double }}
      onPress={() => change(!double)}
      className="min-h-[72px] flex-row items-center gap-4 rounded-3xl bg-surface px-5 mb-3 active:opacity-70"
      style={{ borderWidth: 1.4, borderColor: softEdge(colors, contrast) }}
    >
      <View className="w-12 h-12 rounded-2xl items-center justify-center bg-primary/10">
        <MaterialIcons name="touch-app" size={24} color={colors.heading} />
      </View>
      <View className="flex-1">
        <Text className="font-hanken-extrabold text-heading text-[17px]">Emergência com dois toques</Text>
        <Text className="font-hanken text-muted text-[14px]">
          {double ? 'Ligado · toque duas vezes rápido no botão' : 'Desligado · segure o botão por 1,5 segundo'}
        </Text>
      </View>
      <AnimatedSwitch value={double} onValueChange={change} decorative />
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
  onOpenNotifications,
  notificationsSubtitle,
  onOpenTerms,
  onOpenPrivacy,
  onOpenEmergency,
  onChangePhoto,
  hasPhoto = false,
  onSignOut,
  onDeleteAccount,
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
  onOpenNotifications: () => void
  notificationsSubtitle: string
  onOpenTerms: () => void
  onOpenPrivacy: () => void
  onOpenEmergency: () => void
  /** Abre a escolha de foto (câmera, galeria ou remover). */
  onChangePhoto: () => void
  hasPhoto?: boolean
  onSignOut: () => void
  /** Abre a exclusão da conta (confirmação em duas etapas). */
  onDeleteAccount: () => void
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

        {/* Foto de perfil acima do título, centralizada; tocar nela troca a foto */}
        <View className="items-center mt-2 mb-7">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hasPhoto ? 'Alterar foto de perfil' : 'Adicionar foto de perfil'}
            onPress={onChangePhoto}
            className="active:opacity-70"
          >
            <Avatar size={112} />
            <View
              className="absolute right-0 bottom-0 w-10 h-10 rounded-full items-center justify-center bg-primary"
              style={{ borderWidth: 2, borderColor: colors.page }}
            >
              <MaterialIcons name="photo-camera" size={20} color={colors.onPrimary} />
            </View>
          </Pressable>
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
        <SettingsRow
          icon="notifications"
          title="Notificações"
          subtitle={notificationsSubtitle}
          onPress={onOpenNotifications}
        />
        <EmergencyTriggerRow />
        <ContrastRow />
        <AnimationsRow />
        <SettingsRow icon="description" title="Termos de Uso" subtitle="As regras para usar o Elder+" onPress={onOpenTerms} />
        <SettingsRow
          icon="privacy-tip"
          title="Política de Privacidade"
          subtitle="Como cuidamos dos seus dados"
          onPress={onOpenPrivacy}
        />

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

        {/* Exclusão da conta (exigência da loja): discreta, no fim, e com confirmação em duas etapas. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Excluir minha conta"
          accessibilityHint="Apaga a conta e os dados. Não pode ser desfeito."
          onPress={onDeleteAccount}
          className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl mt-3 active:opacity-70"
          style={{ backgroundColor: colors.dangerTint(0.08) }}
        >
          <MaterialIcons name="delete-forever" size={21} color={colors.danger} />
          <Text className="font-hanken-bold text-base" style={{ color: colors.danger }}>
            Excluir minha conta
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  )
}
