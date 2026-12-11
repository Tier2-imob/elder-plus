import { FlatList, Pressable, Text, View } from 'react-native'

import { CountBadge } from '@/components/CountBadge'
import { listTime } from '@/services/notes'
import type { ChatInfo } from '@/state/circle-notes-context'

/** A prévia de uma linha da lista: quem escreveu e o começo do recado. */
function previewOf(chat: ChatInfo): string {
  if (chat.status === 'pending') return 'Sua entrada ainda aguarda aprovação.'
  if (chat.status === 'error') return 'Sem conexão para ler os recados.'
  if (chat.status === 'loading') return 'Carregando…'
  const note = chat.latest
  if (!note) return 'Nenhum recado ainda. Toque para escrever.'
  const mine = note.authorUid === chat.me?.uid
  const who = mine ? 'Você' : note.authorName.split(' ')[0]
  const personal = note.toUid ? (mine ? ` (pessoal para ${note.toName?.split(' ')[0] ?? ''})` : ' (pessoal)') : ''
  return `${who}${personal}: ${note.text}`
}

/** A lista de conversas do mural: um círculo por linha, como as conversas de um aplicativo de mensagens. */
export function ChatList({
  chats,
  onOpen,
  header,
  bottomPadding,
}: {
  chats: ChatInfo[]
  onOpen: (circleId: string) => void
  header: React.ReactElement
  bottomPadding: number
}) {
  const now = new Date()
  return (
    <FlatList
      data={chats}
      keyExtractor={(chat) => chat.circleId}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: bottomPadding }}
      renderItem={({ item: chat }) => {
        const openable = chat.status === 'ready' || chat.status === 'loading'
        const when = chat.latest?.createdAt
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${chat.name}${chat.unread.total > 0 ? `, ${chat.unread.total} recados novos` : ''}`}
            accessibilityState={{ disabled: !openable }}
            disabled={!openable}
            onPress={() => onOpen(chat.circleId)}
            className="min-h-[76px] flex-row items-center gap-3.5 py-3 active:opacity-70"
          >
            <View className="w-[52px] h-[52px] rounded-full items-center justify-center bg-primary">
              <Text className="font-hanken-extrabold text-onPrimary text-xl">{chat.name.trim().charAt(0).toUpperCase() || '?'}</Text>
            </View>
            <View className="flex-1">
              <View className="flex-row items-center gap-2">
                <Text className="flex-1 font-hanken-bold text-heading text-[17px]" numberOfLines={1}>
                  {chat.name}
                </Text>
                {when ? <Text className="font-hanken text-muted text-[12px]">{listTime(when, now)}</Text> : null}
              </View>
              <View className="flex-row items-center gap-2 mt-0.5">
                <Text
                  className={`flex-1 font-hanken text-[14px] ${chat.unread.total > 0 ? 'text-ink' : 'text-muted'}`}
                  numberOfLines={1}
                >
                  {previewOf(chat)}
                </Text>
                <CountBadge count={chat.unread.total} label={`${chat.unread.total} novos`} />
              </View>
              {chat.inactive ? <Text className="font-hanken text-muted text-[12px] mt-0.5">Círculo inativo · somente leitura</Text> : null}
            </View>
          </Pressable>
        )
      }}
      ItemSeparatorComponent={() => <View className="h-px bg-hairline" />}
    />
  )
}
