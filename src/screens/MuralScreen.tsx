import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, BackHandler, Pressable, Text, View } from 'react-native'

import { ChatList } from '@/components/mural/ChatList'
import { ChatView } from '@/components/mural/ChatView'
import { ScreenHeader } from '@/components/ScreenHeader'
import { useCircle } from '@/state/circle-context'
import { useNotes } from '@/state/circle-notes-context'
import { useHideTabChrome } from '@/state/tab-chrome'
import { useColors } from '@/theme/theme-context'

/**
 * A aba do mural de recados, no jeito de um aplicativo de mensagens: a lista dos círculos do usuário e,
 * ao tocar em um, a conversa dele (com campo de texto). Com a conversa aberta a barra de abas some e o
 * botão voltar do aparelho volta para a lista. Sem nenhum círculo, a tela avisa e leva ao Cuidados.
 */
export function MuralScreen({ topInset, bottomInset }: { topInset: number; bottomInset: number }) {
  const colors = useColors()
  const router = useRouter()
  const { circleLoading, circleLoadError } = useCircle()
  const { chats } = useNotes()
  const [openId, setOpenId] = useState<string | null>(null)
  const open = chats.find((c) => c.circleId === openId) ?? null

  useHideTabChrome(open !== null)
  useEffect(() => {
    if (!open) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpenId(null)
      return true
    })
    return () => sub.remove()
  }, [open])

  if (open) {
    return <ChatView chat={open} onBack={() => setOpenId(null)} topInset={topInset} bottomInset={bottomInset} />
  }

  const header = (
    <View className="mb-3">
      <Text accessibilityRole="header" className="font-hanken-bold text-heading text-2xl">
        Mural de recados
      </Text>
      <Text className="font-hanken text-muted text-[15px] leading-[22px] mt-1">
        Escolha um círculo para ver e escrever os recados dele.
      </Text>
    </View>
  )

  return (
    <View className="flex-1 bg-page">
      <ScreenHeader topInset={topInset} style={{ marginBottom: 10 }} />
      {chats.length > 0 ? (
        <ChatList chats={chats} onOpen={setOpenId} bottomPadding={bottomInset + 116} header={header} />
      ) : (
        <View className="px-6">
          {header}
          {circleLoading ? (
            <View className="items-center py-10">
              <ActivityIndicator color={colors.heading} />
            </View>
          ) : circleLoadError ? (
            <Text accessibilityRole="alert" className="font-hanken text-terracottaDark text-[15px] leading-[22px] mt-4">
              Não foi possível carregar seus círculos. Verifique sua conexão e tente de novo.
            </Text>
          ) : (
            <View className="items-center rounded-3xl px-6 py-8 mt-4" style={{ backgroundColor: colors.tint(0.07) }}>
              <MaterialIcons name="forum" size={36} color={colors.heading} />
              <Text className="font-hanken-bold text-heading text-[17px] text-center mt-3">
                Você ainda não está em nenhum círculo
              </Text>
              <Text className="font-hanken text-ink text-[15px] leading-[22px] text-center mt-1">
                O mural reúne os recados dos seus círculos de cuidado. Crie um círculo ou entre em um com um convite para começar.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ir para Cuidados"
                onPress={() => router.navigate('/care' as never)}
                className="min-h-[48px] px-6 mt-5 flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-90"
              >
                <MaterialIcons name="medical-services" size={18} color={colors.onPrimary} />
                <Text className="font-hanken-bold text-base text-onPrimary">Ir para Cuidados</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </View>
  )
}
