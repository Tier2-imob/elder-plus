import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { ModalSheet } from '@/components/care/TaskPickers'
import { readCache, writeCache } from '@/services/local-cache'
import { useNotifications } from '@/state/notifications-context'
import { Modal, useColors } from '@/theme/theme-context'

const ASKED_KEY = 'notification-prompt-asked'

/**
 * Pergunta uma vez, de forma clara, se a pessoa quer receber avisos (antes da janela do sistema, que
 * não explica nada). Só aparece quando o Android ainda não perguntou e a pessoa ainda não respondeu aqui.
 */
export function NotificationPrompt() {
  const colors = useColors()
  const { permission, request } = useNotifications()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (permission !== 'undetermined') return
    let alive = true
    void readCache<boolean>(ASKED_KEY).then((asked) => alive && !asked && setOpen(true))
    return () => {
      alive = false
    }
  }, [permission])

  function close() {
    setOpen(false)
    void writeCache(ASKED_KEY, true)
  }

  async function enable() {
    close()
    await request()
  }

  if (!open) return null
  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <ModalSheet onClose={close}>
        <View className="items-center">
          <View className="w-16 h-16 rounded-3xl items-center justify-center bg-primary/10 mb-4">
            <MaterialIcons name="notifications-active" size={30} color={colors.heading} />
          </View>
          <Text accessibilityRole="header" className="font-hanken-extrabold text-heading text-xl mb-2 text-center">
            Receber avisos do cuidado?
          </Text>
          <Text className="font-hanken text-muted text-[15px] leading-[22px] text-center mb-5">
            Lembramos a hora dos remédios e das tarefas, e avisamos de recados e pedidos do círculo. Por privacidade, o
            texto na tela bloqueada não mostra nomes nem dados de saúde. Você pode mudar isso em Minha conta.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ativar notificações"
            onPress={() => void enable()}
            className="w-full min-h-[56px] rounded-2xl items-center justify-center bg-primary active:opacity-90"
          >
            <Text className="font-hanken-bold text-base text-onPrimary">Ativar notificações</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Agora não"
            onPress={close}
            className="w-full min-h-[56px] rounded-2xl items-center justify-center mt-3 active:opacity-70"
            style={{ backgroundColor: colors.tint(0.06) }}
          >
            <Text className="font-hanken-bold text-base text-heading">Agora não</Text>
          </Pressable>
        </View>
      </ModalSheet>
    </Modal>
  )
}
