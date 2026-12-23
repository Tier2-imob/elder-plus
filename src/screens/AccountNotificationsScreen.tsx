import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, ScrollView, Text, View } from 'react-native'

import { AccountSubHeader } from '@/components/AccountSubHeader'
import { AnimatedSwitch } from '@/components/AnimatedSwitch'
import { softEdge } from '@/components/care/TaskPickers'
import {
  CATEGORY_INFO,
  NOTIFICATION_CATEGORIES,
  QUIET_END_HOUR,
  QUIET_START_HOUR,
  type NotificationCategory,
  type NotificationPrefs,
} from '@/services/notifications/categories.ts'
import type { PermissionState } from '@/services/notifications/push'
import { useColors, useTheme } from '@/theme/theme-context'

const CATEGORY_ICONS: Record<NotificationCategory, keyof typeof MaterialIcons.glyphMap> = {
  mural: 'forum',
  tarefas: 'checklist',
  medicamentos: 'medication',
  familia: 'groups',
  emergencia: 'emergency',
  conta: 'person',
}

function SwitchRow({
  icon,
  title,
  description,
  value,
  onChange,
}: {
  icon: keyof typeof MaterialIcons.glyphMap
  title: string
  description: string
  value: boolean
  onChange: (next: boolean) => void
}) {
  const colors = useColors()
  const { contrast } = useTheme()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      className="min-h-[72px] flex-row items-center gap-4 rounded-3xl bg-surface px-5 py-3 mb-3 active:opacity-70"
      style={{ borderWidth: 1.4, borderColor: softEdge(colors, contrast) }}
    >
      <View className="w-12 h-12 rounded-2xl items-center justify-center bg-primary/10">
        <MaterialIcons name={icon} size={24} color={colors.heading} />
      </View>
      <View className="flex-1">
        <Text className="font-hanken-extrabold text-heading text-[17px]">{title}</Text>
        <Text className="font-hanken text-muted text-[14px] leading-[19px]">{description}</Text>
      </View>
      <AnimatedSwitch value={value} onValueChange={onChange} decorative />
    </Pressable>
  )
}

/** "Notificações": a permissão do aparelho, uma chave por categoria, o silêncio da noite e a privacidade do texto. */
export function AccountNotificationsScreen({
  permission,
  prefs,
  loading,
  topInset = 0,
  onRequestPermission,
  onOpenSystemSettings,
  onChange,
  onBack,
}: {
  permission: PermissionState
  prefs: NotificationPrefs
  loading: boolean
  topInset?: number
  onRequestPermission: () => void
  onOpenSystemSettings: () => void
  onChange: (next: NotificationPrefs) => void
  onBack: () => void
}) {
  const colors = useColors()
  const on = permission === 'granted'
  return (
    <View className="flex-1 bg-page">
      <ScrollView contentContainerStyle={{ paddingTop: topInset + 16, paddingHorizontal: 24, paddingBottom: 40 }}>
        <AccountSubHeader
          title="Notificações"
          description="Escolha quais avisos receber neste aparelho. Eles chegam mesmo com o aplicativo fechado."
          onBack={onBack}
        />

        {!on ? (
          <View className="rounded-3xl px-5 py-4 mb-5" style={{ backgroundColor: colors.tint(0.06) }}>
            <Text className="font-hanken-extrabold text-heading text-[17px] mb-1">
              {permission === 'unsupported' ? 'Indisponível nesta versão' : 'Notificações desligadas'}
            </Text>
            <Text className="font-hanken text-heading text-[15px] leading-[22px]">
              {permission === 'unsupported'
                ? 'Esta versão do aplicativo ainda não recebe notificações. Instale a versão mais recente.'
                : permission === 'blocked'
                  ? 'Elas estão desligadas nas configurações do Android. Ative lá para receber os avisos.'
                  : 'Ative para receber lembretes de remédios e tarefas e avisos do círculo.'}
            </Text>
            {permission === 'unsupported' ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={permission === 'blocked' ? 'Abrir configurações do Android' : 'Ativar notificações'}
                onPress={permission === 'blocked' ? onOpenSystemSettings : onRequestPermission}
                className="min-h-[52px] rounded-2xl items-center justify-center mt-3 bg-primary active:opacity-90"
              >
                <Text className="font-hanken-bold text-base text-onPrimary">
                  {permission === 'blocked' ? 'Abrir configurações' : 'Ativar notificações'}
                </Text>
              </Pressable>
            )}
          </View>
        ) : null}

        <View style={{ opacity: on && !loading ? 1 : 0.5 }} pointerEvents={on && !loading ? 'auto' : 'none'}>
          <Text className="font-hanken-extrabold text-heading text-[18px] mb-3">Avisos</Text>
          {NOTIFICATION_CATEGORIES.map((key) => (
            <SwitchRow
              key={key}
              icon={CATEGORY_ICONS[key]}
              title={CATEGORY_INFO[key].label}
              description={CATEGORY_INFO[key].description}
              value={prefs.categories[key]}
              onChange={(next) => onChange({ ...prefs, categories: { ...prefs.categories, [key]: next } })}
            />
          ))}

          <Text className="font-hanken-extrabold text-heading text-[18px] mt-4 mb-3">Horário e privacidade</Text>
          <SwitchRow
            icon="bedtime"
            title="Silêncio à noite"
            description={`Das ${QUIET_START_HOUR}h às ${QUIET_END_HOUR}h só chegam os avisos urgentes: emergência e medicamentos.`}
            value={prefs.quietHours}
            onChange={(next) => onChange({ ...prefs, quietHours: next })}
          />
          <SwitchRow
            icon="visibility"
            title="Mostrar detalhes na tela bloqueada"
            description="Desligado, o aviso diz só “Hora do medicamento”, sem nomes. Ligado, mostra o nome do remédio, da tarefa e de quem escreveu."
            value={prefs.showDetails}
            onChange={(next) => onChange({ ...prefs, showDetails: next })}
          />
        </View>
      </ScrollView>
    </View>
  )
}
