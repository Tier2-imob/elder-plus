import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import { CountBadge } from '@/components/CountBadge'
import type { NoteDoc } from '@/services/firebase/notes'
import { NOTE_MAX, chatRows, cleanNote, clockTime, type NoteKind } from '@/services/notes'
import { useNotes, type ChatInfo } from '@/state/circle-notes-context'
import { useColors } from '@/theme/theme-context'

/** Uma conversa de um círculo: duas seleções ("Círculo" e "Pessoais"), os recados como balões e o campo de texto. */
export function ChatView({
  chat,
  onBack,
  topInset,
  bottomInset,
}: {
  chat: ChatInfo
  onBack: () => void
  topInset: number
  bottomInset: number
}) {
  const colors = useColors()
  const { markSeen, leave, post, remove } = useNotes()
  const [kind, setKind] = useState<NoteKind>('circle')
  const [text, setText] = useState('')
  const [recipientUid, setRecipientUid] = useState<string | undefined>(undefined)
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  const circleId = chat.circleId

  // O teclado cobre a parte de baixo da tela (o Android não redimensiona a janela): quando ele abre,
  // medimos quanto dela ele cobre e levantamos o campo de texto por esse tanto.
  const rootRef = useRef<View>(null)
  const [lift, setLift] = useState(0)
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (event) => {
      const keyboardTop = event.endCoordinates.screenY
      rootRef.current?.measureInWindow((_x, y, _w, height) => setLift(Math.max(0, y + height - keyboardTop)))
    })
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setLift(0))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  // Olhar uma seleção tira os recados dela da contagem de novos; sair dela apaga a divisória "Novos recados".
  const unreadHere = kind === 'circle' ? chat.unread.circle : chat.unread.direct
  useEffect(() => {
    if (unreadHere > 0) markSeen(circleId, kind)
  }, [circleId, kind, unreadHere, markSeen])
  useEffect(() => () => leave(circleId, kind), [circleId, kind, leave])

  const notes = useMemo<NoteDoc[]>(() => {
    if (kind === 'circle') return chat.circleNotes
    const newest = (a: NoteDoc, b: NoteDoc) => (b.createdAt?.getTime() ?? Infinity) - (a.createdAt?.getTime() ?? Infinity)
    return [...chat.received, ...chat.sent].sort(newest)
  }, [kind, chat.circleNotes, chat.received, chat.sent])
  const rows = useMemo(() => chatRows(notes, chat.fresh[kind], new Date()), [notes, chat.fresh, kind])

  const me = chat.me
  const recipient = chat.recipients.find((r) => r.uid === recipientUid) ?? chat.recipients[0]
  const canPost = !chat.inactive && !!me && (kind === 'circle' || !!recipient)
  const clean = cleanNote(text)

  async function send() {
    if (!clean || !canPost || posting) return
    setPosting(true)
    setError(undefined)
    try {
      await post(circleId, { text: clean, to: kind === 'direct' ? (recipient ?? null) : null })
      setText('')
    } catch (e) {
      console.warn('post note failed', e)
      setError('Não foi possível enviar. Verifique sua conexão e tente de novo.')
    } finally {
      setPosting(false)
    }
  }

  function canDelete(note: NoteDoc): boolean {
    if (chat.inactive || !me) return false
    if (note.authorUid === me.uid) return true
    return note.toUid ? note.toUid === me.uid : chat.manager
  }

  function askDelete(note: NoteDoc) {
    if (!canDelete(note)) return
    Alert.alert('Apagar recado?', 'Ele some para todos que o veem.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: () => {
          remove(circleId, note).catch((e) => {
            console.warn('delete note failed', e)
            setError('Não foi possível apagar o recado.')
          })
        },
      },
    ])
  }

  const circleBubble = (mine: boolean) =>
    mine ? { bg: colors.primary, text: colors.onPrimary, soft: colors.alpha(colors.onPrimary, 0.75) } : { bg: colors.tint(0.08), text: colors.ink, soft: colors.muted }
  const directBubble = (mine: boolean) =>
    mine
      ? { bg: colors.terracotta, text: colors.onTerracotta, soft: colors.alpha(colors.onTerracotta, 0.75) }
      : { bg: colors.alpha(colors.terracotta, 0.22), text: colors.ink, soft: colors.muted }

  return (
    <View ref={rootRef} className="flex-1 bg-page">
      {/* Topo: voltar, o círculo e as duas seleções */}
      <View style={{ paddingTop: topInset + 8 }} className="px-4 pb-3 bg-page">
        <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar para a lista de círculos"
            onPress={onBack}
            hitSlop={6}
            className="w-12 h-12 items-center justify-center rounded-full active:opacity-60"
          >
            <MaterialIcons name="arrow-back" size={26} color={colors.heading} />
          </Pressable>
          <View className="w-10 h-10 rounded-full items-center justify-center bg-primary">
            <Text className="font-hanken-extrabold text-onPrimary text-base">{chat.name.trim().charAt(0).toUpperCase() || '?'}</Text>
          </View>
          <Text accessibilityRole="header" className="flex-1 font-hanken-bold text-heading text-lg" numberOfLines={1}>
            {chat.name}
          </Text>
        </View>
        <View className="flex-row gap-2 mt-3" accessibilityRole="tablist">
          <KindTab label="Círculo" active={kind === 'circle'} count={chat.unread.circle} onPress={() => setKind('circle')} />
          <KindTab label="Pessoais" active={kind === 'direct'} count={chat.unread.direct} onPress={() => setKind('direct')} />
        </View>
      </View>

      {/* Os recados: o mais novo embaixo */}
      {chat.status === 'loading' ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.heading} />
        </View>
      ) : (
        <FlatList
          data={rows}
          inverted
          keyExtractor={(row) => (row.kind === 'note' ? row.note.id : row.key)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-6">
              <Text className="font-hanken text-muted text-[15px] text-center">
                {kind === 'circle' ? 'Ainda não há recados neste círculo. Escreva o primeiro.' : 'Você ainda não trocou recados pessoais neste círculo.'}
              </Text>
            </View>
          }
          renderItem={({ item: row }) => {
            if (row.kind === 'day') {
              return (
                <View className="items-center my-3">
                  <Text className="font-hanken-bold text-muted text-[12px] px-3 py-1 rounded-full" style={{ backgroundColor: colors.tint(0.08) }}>
                    {row.label}
                  </Text>
                </View>
              )
            }
            if (row.kind === 'new') {
              return (
                <View className="items-center my-2">
                  <Text className="font-hanken-bold text-onPrimary text-[12px] px-3 py-1 rounded-full bg-terracottaDark">Novos recados</Text>
                </View>
              )
            }
            const note = row.note
            const mine = note.authorUid === me?.uid
            const tone = note.toUid ? directBubble(mine) : circleBubble(mine)
            const who = note.toUid ? (mine ? `Para ${note.toName ?? ''}` : note.authorName) : mine ? '' : note.authorName
            return (
              <View className={`mb-1.5 ${mine ? 'items-end' : 'items-start'}`}>
                <Pressable
                  accessibilityRole="text"
                  accessibilityHint={canDelete(note) ? 'Segure para apagar' : undefined}
                  onLongPress={() => askDelete(note)}
                  delayLongPress={450}
                  className="max-w-[82%] rounded-2xl px-3.5 py-2"
                  style={{
                    backgroundColor: tone.bg,
                    borderBottomRightRadius: mine ? 6 : 16,
                    borderBottomLeftRadius: mine ? 16 : 6,
                  }}
                >
                  {who ? (
                    <Text className="font-hanken-bold text-[13px] mb-0.5" style={{ color: tone.text }} numberOfLines={1}>
                      {who}
                    </Text>
                  ) : null}
                  <Text selectable className="font-hanken text-[16px] leading-[22px]" style={{ color: tone.text }}>
                    {note.text}
                  </Text>
                  <Text className="font-hanken text-[11px] mt-1 self-end" style={{ color: tone.soft }}>
                    {note.createdAt ? clockTime(note.createdAt) : '…'}
                  </Text>
                </Pressable>
              </View>
            )
          }}
        />
      )}

      {error ? (
        <Text accessibilityRole="alert" className="font-hanken-medium text-terracottaDark text-[14px] px-5 pb-2">
          {error}
        </Text>
      ) : null}

      {/* Quem recebe (só nos pessoais) e o campo de texto */}
      {chat.inactive ? (
        <View style={{ paddingBottom: bottomInset + 12 }} className="px-5 pt-3">
          <Text className="font-hanken text-muted text-[14px] text-center">Círculo inativo: os recados ficam só para leitura.</Text>
        </View>
      ) : (
        <View style={{ paddingBottom: lift > 0 ? lift + 8 : bottomInset + 10 }} className="px-3 pt-2">
          {kind === 'direct' ? (
            chat.recipients.length === 0 ? (
              <Text className="font-hanken text-muted text-[13px] px-2 pb-2">Não há outros membros ativos neste círculo para receber um recado pessoal.</Text>
            ) : (
              <View className="pb-2">
                <Text className="font-hanken-bold text-muted text-[12px] px-2 mb-1">Para quem</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 4 }}>
                  {chat.recipients.map((r) => {
                    const selected = r.uid === recipient?.uid
                    return (
                      <Pressable
                        key={r.uid}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setRecipientUid(r.uid)}
                        className="min-h-[40px] px-4 items-center justify-center rounded-full active:opacity-80"
                        style={{ backgroundColor: selected ? colors.terracotta : colors.tint(0.08) }}
                      >
                        <Text className="font-hanken-bold text-[14px]" style={{ color: selected ? colors.onTerracotta : colors.heading }}>
                          {r.name}
                        </Text>
                      </Pressable>
                    )
                  })}
                </ScrollView>
              </View>
            )
          ) : null}
          <View className="flex-row items-end gap-2">
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={kind === 'direct' && recipient ? `Recado pessoal para ${recipient.name}` : 'Escreva um recado'}
              placeholderTextColor={colors.placeholder}
              multiline
              maxLength={NOTE_MAX}
              editable={canPost}
              accessibilityLabel="Escrever recado"
              className="flex-1 min-h-[48px] max-h-[120px] rounded-3xl bg-field px-4 py-3 font-hanken text-[16px] text-ink"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Enviar recado"
              accessibilityState={{ disabled: !clean || !canPost || posting }}
              disabled={!clean || !canPost || posting}
              onPress={send}
              className="w-12 h-12 items-center justify-center rounded-full bg-primary active:opacity-85"
              style={{ opacity: clean && canPost && !posting ? 1 : 0.45 }}
            >
              {posting ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <MaterialIcons name="send" size={22} color={colors.onPrimary} />}
            </Pressable>
          </View>
        </View>
      )}
    </View>
  )
}

function KindTab({ label, active, count, onPress }: { label: string; active: boolean; count: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`flex-1 min-h-[44px] flex-row items-center justify-center gap-2 rounded-2xl active:opacity-80 ${active ? 'bg-primary' : 'bg-field'}`}
    >
      <Text className={`font-hanken-bold text-[15px] ${active ? 'text-onPrimary' : 'text-ink'}`}>{label}</Text>
      <CountBadge count={count} label={`${count} novos`} />
    </Pressable>
  )
}
