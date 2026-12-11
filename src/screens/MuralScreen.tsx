import { useEffect, useState } from 'react'
import { BackHandler, Text, View } from 'react-native'

import { ChatList } from '@/components/mural/ChatList'
import { ChatView } from '@/components/mural/ChatView'
import { ScreenHeader } from '@/components/ScreenHeader'
import { useNotes } from '@/state/circle-notes-context'
import { useHideTabChrome } from '@/state/tab-chrome'

/**
 * A aba do mural de recados, no jeito de um aplicativo de mensagens: a lista dos círculos do usuário e,
 * ao tocar em um, a conversa dele (com campo de texto). Com a conversa aberta a barra de abas some e o
 * botão voltar do aparelho volta para a lista.
 */
export function MuralScreen({ topInset, bottomInset }: { topInset: number; bottomInset: number }) {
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

  return (
    <View className="flex-1 bg-page">
      <ScreenHeader topInset={topInset} style={{ marginBottom: 10 }} />
      <ChatList
        chats={chats}
        onOpen={setOpenId}
        bottomPadding={bottomInset + 116}
        header={
          <View className="mb-3">
            <Text accessibilityRole="header" className="font-hanken-bold text-heading text-2xl">
              Mural de recados
            </Text>
            <Text className="font-hanken text-muted text-[15px] leading-[22px] mt-1">
              Escolha um círculo para ver e escrever os recados dele.
            </Text>
          </View>
        }
      />
    </View>
  )
}
