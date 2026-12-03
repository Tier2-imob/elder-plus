import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'

import { NOTE_MAX, cleanNote, formatNoteDate } from '@/services/notes'

export type BoardNote = { id: string; text: string; authorUid: string; authorName: string; createdAt: Date | null }

export type NotesBoardData = {
  notes: BoardNote[]
  loading: boolean
  error: boolean
  /** The viewer's uid, to mark their own notes. */
  meUid: string
  /** Any active member can leave a note, unless the circle is inactive (read-only). */
  canPost: boolean
  /** A manager can delete anyone's note; everybody can delete their own. */
  canDeleteAny: boolean
  onPost: (text: string) => Promise<void>
  onDelete: (noteId: string) => Promise<void>
}

/**
 * The "Mural de recados" of the person's profile: short messages the circle's members leave for each
 * other, newest first. Live, so a note written on another phone shows up here.
 */
export function NotesBoard({
  notes,
  loading,
  error,
  meUid,
  canPost,
  canDeleteAny,
  onPost,
  onDelete,
}: NotesBoardData) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | undefined>(undefined)
  // The note whose delete was tapped once and waits for the second tap.
  const [confirming, setConfirming] = useState<string | null>(null)

  const clean = cleanNote(text)
  const now = new Date()

  async function publish() {
    if (!clean || busy) return
    setBusy(true)
    setMessage(undefined)
    try {
      await onPost(clean)
      setText('')
    } catch (e) {
      console.warn('postNote failed', e)
      setMessage('Não foi possível publicar o recado. Verifique sua conexão e tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    if (confirming !== id) return setConfirming(id)
    setConfirming(null)
    setMessage(undefined)
    try {
      await onDelete(id)
    } catch (e) {
      console.warn('deleteNote failed', e)
      setMessage('Não foi possível excluir o recado. Tente de novo.')
    }
  }

  return (
    <View className="mb-6">
      <Text accessibilityRole="header" className="font-hanken-bold text-navy text-2xl mb-1">
        Mural de recados
      </Text>
      <Text className="font-hanken text-muted text-[15px] leading-[22px] mb-4">
        Recados curtos entre quem participa do círculo.
      </Text>

      {canPost ? (
        <View className="mb-4">
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Escreva um recado…"
            placeholderTextColor="#606E78"
            multiline
            maxLength={NOTE_MAX}
            textAlignVertical="top"
            accessibilityLabel="Escrever um recado para o mural"
            className="min-h-[88px] rounded-2xl border-[1.6px] border-hairline bg-white px-4 py-3 font-hanken text-[15px] text-ink"
          />
          <View className="flex-row items-center justify-between mt-2">
            <Text className="font-hanken text-muted text-[13px]">
              {text.length}/{NOTE_MAX}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Publicar recado"
              accessibilityState={{ disabled: !clean || busy, busy }}
              disabled={!clean || busy}
              onPress={publish}
              className="min-h-[48px] px-6 flex-row items-center justify-center gap-2 rounded-2xl bg-navy active:opacity-90"
              style={{ opacity: clean && !busy ? 1 : 0.45 }}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialIcons name="send" size={18} color="#FFFFFF" />
              )}
              <Text className="font-hanken-bold text-base text-white">Publicar</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {message ? (
        <Text accessibilityRole="alert" className="font-hanken-medium text-terracottaDark text-[14px] mb-3">
          {message}
        </Text>
      ) : null}

      {loading && notes.length === 0 ? (
        <Text className="font-hanken text-muted text-sm py-2">Carregando recados…</Text>
      ) : error && notes.length === 0 ? (
        <Text className="font-hanken text-terracottaDark text-[15px] py-2">
          Não foi possível carregar o mural. Verifique sua conexão.
        </Text>
      ) : notes.length === 0 ? (
        <View className="items-center rounded-2xl border border-hairline bg-white px-6 py-8">
          <MaterialIcons name="forum" size={28} color="#11375C" />
          <Text className="font-hanken text-muted text-[15px] text-center mt-2">
            Nenhum recado ainda.{canPost ? ' Escreva o primeiro.' : ''}
          </Text>
        </View>
      ) : (
        notes.map((note) => {
          const mine = note.authorUid === meUid
          const canDelete = mine || canDeleteAny
          return (
            <View key={note.id} className="rounded-2xl border border-hairline bg-white p-4 mb-3">
              <View className="flex-row items-center gap-2 mb-1.5">
                <Text className="flex-1 font-hanken-bold text-navy text-[15px]" numberOfLines={1}>
                  {mine ? `${note.authorName} (você)` : note.authorName}
                </Text>
                <Text className="font-hanken text-muted text-[13px]">
                  {note.createdAt ? formatNoteDate(note.createdAt, now) : 'agora'}
                </Text>
              </View>
              <Text className="font-hanken text-ink text-[16px] leading-6">{note.text}</Text>
              {canDelete && canPost ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={confirming === note.id ? 'Confirmar a exclusão do recado' : 'Excluir recado'}
                  onPress={() => remove(note.id)}
                  className="min-h-[44px] self-start flex-row items-center gap-1.5 mt-2 active:opacity-60"
                >
                  <MaterialIcons name="delete-outline" size={18} color="#C0392B" />
                  <Text className="font-hanken-bold text-[13px]" style={{ color: '#C0392B' }}>
                    {confirming === note.id ? 'Toque de novo para confirmar' : 'Excluir'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )
        })
      )}
    </View>
  )
}
