import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import { CancelButton, ModalSheet } from '@/components/care/TaskPickers'
import type { NoteDoc } from '@/services/firebase/notes'
import { NOTE_MAX, cleanNote, formatNoteDate, type NoteKind } from '@/services/notes'
import { useCircleNotes, type NoteRecipient } from '@/state/circle-notes-context'
import { Modal, useColors, type Colors } from '@/theme/theme-context'

// Recados do círculo ficam na cor principal (navy); o de um integrante só, em terracota (com texto escuro).
const colorsOf = (note: NoteDoc, c: Colors) =>
  note.toUid
    ? { bg: c.terracotta, text: c.onTerracotta, soft: c.alpha(c.onTerracotta, 0.78) }
    : { bg: c.primary, text: c.onPrimary, soft: c.alpha(c.onPrimary, 0.8) }

/** The count badge on a tab, a button or the mural icon. Renders nothing for 0. */
export function CountBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null
  return (
    <View
      accessible
      accessibilityLabel={label}
      className="min-w-[20px] h-5 px-1.5 items-center justify-center rounded-full bg-terracottaDark"
    >
      <Text className="font-hanken-bold text-onPrimary text-[12px]">{count > 9 ? '9+' : count}</Text>
    </View>
  )
}

/**
 * The mural: notes as blocks on a board, in two selections — "Para o círculo" (navy blocks everybody
 * sees) and "Para mim" (terracotta blocks sent to one member: the ones received, and the ones the
 * viewer sent). A block shows its author and the start of the note; tapping it opens the whole note, and
 * tapping outside closes it. Live, so a note written on another phone shows up here.
 */
export function NotesBoard({ title = 'Mural de recados' }: { title?: string }) {
  const colors = useColors()
  const board = useCircleNotes()
  const { circleNotes, received, sent, loading, error, meUid, canPost, unread, fresh, markSeen, leave } = board
  const [tab, setTab] = useState<NoteKind>('circle')
  const [opened, setOpened] = useState<NoteDoc | null>(null)
  const [composing, setComposing] = useState(false)
  const focused = useIsFocused()

  // Looking at a kind of note stops it counting as new; leaving it clears the "novo" marks.
  const unreadHere = tab === 'circle' ? unread.circle : unread.direct
  useEffect(() => {
    if (focused && unreadHere > 0) markSeen(tab)
  }, [focused, tab, unreadHere, markSeen])
  useEffect(() => {
    if (!focused) return
    return () => leave(tab)
  }, [focused, tab, leave])

  const now = new Date()
  const empty = tab === 'circle' ? circleNotes.length === 0 : received.length === 0 && sent.length === 0

  return (
    <View className="mb-6 rounded-3xl bg-field p-4">
      <View className="flex-row items-center gap-3 mb-1">
        <Text accessibilityRole="header" className="flex-1 font-hanken-bold text-heading text-2xl">
          {title}
        </Text>
        <CountBadge count={unread.total} label={`${unread.total} recados novos`} />
      </View>
      <Text className="font-hanken text-muted text-[15px] leading-[22px] mb-4">
        Recados curtos entre quem participa do círculo.
      </Text>

      <View className="flex-row gap-2 mb-4" accessibilityRole="tablist">
        <TabButton label="Para o círculo" active={tab === 'circle'} count={unread.circle} onPress={() => setTab('circle')} />
        <TabButton label="Para mim" active={tab === 'direct'} count={unread.direct} onPress={() => setTab('direct')} />
      </View>

      {canPost ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Escrever um recado"
          onPress={() => setComposing(true)}
          className="min-h-[48px] self-start px-5 mb-4 flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:opacity-90"
        >
          <MaterialIcons name="edit" size={18} color={colors.onPrimary} />
          <Text className="font-hanken-bold text-base text-onPrimary">Novo recado</Text>
        </Pressable>
      ) : null}

      {loading && empty ? (
        <Text className="font-hanken text-muted text-sm py-2">Carregando recados…</Text>
      ) : error && empty ? (
        <Text className="font-hanken text-terracottaDark text-[15px] py-2">
          Não foi possível carregar o mural. Verifique sua conexão.
        </Text>
      ) : empty ? (
        <View className="items-center rounded-2xl border border-hairline bg-surface px-6 py-8">
          <MaterialIcons name="forum" size={28} color={colors.primary} />
          <Text className="font-hanken text-muted text-[15px] text-center mt-2">
            {tab === 'circle' ? 'Nenhum recado para o círculo ainda.' : 'Nenhum recado direcionado ainda.'}
            {canPost ? ' Escreva o primeiro.' : ''}
          </Text>
        </View>
      ) : tab === 'circle' ? (
        <Blocks notes={circleNotes} meUid={meUid} fresh={fresh} now={now} onOpen={setOpened} />
      ) : (
        <>
          {received.length > 0 ? (
            <>
              <SectionLabel text="Recebidos" />
              <Blocks notes={received} meUid={meUid} fresh={fresh} now={now} onOpen={setOpened} />
            </>
          ) : null}
          {sent.length > 0 ? (
            <>
              <SectionLabel text="Enviados por mim" />
              <Blocks notes={sent} meUid={meUid} fresh={fresh} now={now} onOpen={setOpened} />
            </>
          ) : null}
        </>
      )}

      {opened ? <OpenedNote note={opened} now={now} onClose={() => setOpened(null)} /> : null}
      {composing ? (
        <ComposeModal
          onClose={() => setComposing(false)}
          onPosted={(kind) => {
            setComposing(false)
            setTab(kind)
          }}
        />
      ) : null}
    </View>
  )
}

function TabButton({ label, active, count, onPress }: { label: string; active: boolean; count: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={count > 0 ? `${label}, ${count} novos` : label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`flex-1 min-h-[48px] flex-row items-center justify-center gap-2 rounded-2xl border-[1.6px] active:opacity-80 ${
        active ? 'bg-primary border-primary' : 'bg-surface border-hairline'
      }`}
    >
      <Text className={`font-hanken-bold text-[15px] ${active ? 'text-onPrimary' : 'text-heading'}`}>{label}</Text>
      <CountBadge count={count} label={`${count} novos`} />
    </Pressable>
  )
}

function SectionLabel({ text }: { text: string }) {
  return <Text className="font-hanken-bold text-muted text-[13px] uppercase tracking-wide mb-2">{text}</Text>
}

/** Who the block is from; on a directed note, "De X" / "Para Y" from the viewer's side. */
function byLine(note: NoteDoc, meUid: string): string {
  if (!note.toUid) return note.authorUid === meUid ? `${note.authorName} (você)` : note.authorName
  return note.authorUid === meUid ? `Para ${note.toName ?? ''}` : `De ${note.authorName}`
}

function Blocks({
  notes,
  meUid,
  fresh,
  now,
  onOpen,
}: {
  notes: NoteDoc[]
  meUid: string
  fresh: ReadonlySet<string>
  now: Date
  onOpen: (note: NoteDoc) => void
}) {
  const colors = useColors()
  return (
    <View className="flex-row flex-wrap justify-between mb-2">
      {notes.map((note) => {
        const c = colorsOf(note, colors)
        const isNew = fresh.has(note.id)
        return (
          <Pressable
            key={note.id}
            accessibilityRole="button"
            accessibilityLabel={`${isNew ? 'Novo. ' : ''}Recado, ${byLine(note, meUid)}. ${note.text}`}
            accessibilityHint="Abre o recado inteiro"
            onPress={() => onOpen(note)}
            className="mb-3 rounded-2xl p-3.5 active:opacity-85"
            style={{ width: '48.5%', minHeight: 132, backgroundColor: c.bg }}
          >
            <View className="flex-row items-center gap-2 mb-1.5">
              <Text className="flex-1 font-hanken-bold text-[14px]" style={{ color: c.text }} numberOfLines={1}>
                {byLine(note, meUid)}
              </Text>
              {isNew ? (
                <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: c.text }}>
                  <Text className="font-hanken-bold text-[11px]" style={{ color: c.bg }}>
                    novo
                  </Text>
                </View>
              ) : null}
            </View>
            <Text className="font-hanken text-[15px] leading-5 flex-1" style={{ color: c.text }} numberOfLines={4}>
              {note.text}
            </Text>
            <Text className="font-hanken text-[12px] mt-2" style={{ color: c.soft }}>
              {note.createdAt ? formatNoteDate(note.createdAt, now) : 'agora'}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** The whole note on a bigger card; tapping anywhere outside it closes it. */
function OpenedNote({ note, now, onClose }: { note: NoteDoc; now: Date; onClose: () => void }) {
  const colors = useColors()
  const { meUid, canPost, canDeleteAnyCircle, remove } = useCircleNotes()
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState<string | undefined>(undefined)
  const c = colorsOf(note, colors)
  const canDelete =
    canPost && (note.toUid ? note.authorUid === meUid || note.toUid === meUid : note.authorUid === meUid || canDeleteAnyCircle)

  async function onDelete() {
    if (!confirming) return setConfirming(true)
    setConfirming(false)
    setMessage(undefined)
    try {
      await remove(note)
      onClose()
    } catch (e) {
      console.warn('delete note failed', e)
      setMessage('Não foi possível excluir o recado. Tente de novo.')
    }
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fechar o recado"
        onPress={onClose}
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: 'rgba(22,40,58,0.55)' }}
      >
        <Pressable
          accessible={false}
          onPress={() => {}}
          className="w-full rounded-3xl p-5"
          style={{ backgroundColor: c.bg, maxHeight: '80%' }}
        >
          <Text className="font-hanken-extrabold text-xl" style={{ color: c.text }}>
            {byLine(note, meUid)}
          </Text>
          <Text className="font-hanken text-[13px] mt-0.5 mb-3" style={{ color: c.soft }}>
            {note.toUid ? (note.authorUid === meUid ? 'Só ele vê este recado · ' : 'Só você vê este recado · ') : 'Para o círculo · '}
            {note.createdAt ? formatNoteDate(note.createdAt, now) : 'agora'}
          </Text>
          <ScrollView style={{ flexGrow: 0 }}>
            <Text selectable className="font-hanken text-[17px] leading-[26px]" style={{ color: c.text }}>
              {note.text}
            </Text>
          </ScrollView>
          {message ? (
            <Text accessibilityRole="alert" className="font-hanken-bold text-[14px] mt-3" style={{ color: c.text }}>
              {message}
            </Text>
          ) : null}
          {canDelete ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirming ? 'Confirmar a exclusão do recado' : 'Excluir recado'}
              onPress={onDelete}
              className="min-h-[48px] mt-4 flex-row items-center justify-center gap-2 rounded-2xl bg-surface active:opacity-80"
            >
              <MaterialIcons name="delete-outline" size={20} color={colors.danger} />
              <Text className="font-hanken-bold text-base" style={{ color: colors.danger }}>
                {confirming ? 'Toque de novo para confirmar' : 'Excluir'}
              </Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/** Writing a note: for the whole circle (navy) or for one member only (terracotta). */
function ComposeModal({ onClose, onPosted }: { onClose: () => void; onPosted: (kind: NoteKind) => void }) {
  const colors = useColors()
  const { recipients, post } = useCircleNotes()
  const [text, setText] = useState('')
  const [to, setTo] = useState<NoteRecipient | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | undefined>(undefined)
  const clean = cleanNote(text)
  const direct = to !== null

  async function publish() {
    if (!clean || busy) return
    setBusy(true)
    setMessage(undefined)
    try {
      await post({ text: clean, to })
      onPosted(direct ? 'direct' : 'circle')
    } catch (e) {
      console.warn('post note failed', e)
      setMessage('Não foi possível publicar o recado. Verifique sua conexão e tente de novo.')
      setBusy(false)
    }
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <ModalSheet onClose={onClose} maxHeight="90%">
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
          <Text className="font-hanken-extrabold text-heading text-lg mb-3">Novo recado</Text>

          <Text className="font-hanken-bold text-muted text-[13px] uppercase tracking-wide mb-2">Para quem</Text>
          <View className="flex-row flex-wrap gap-2 mb-4">
            <Chip label="Todo o círculo" selected={!direct} color={colors.primary} onPress={() => setTo(null)} />
            {recipients.map((r) => (
              <Chip
                key={r.uid}
                label={r.name}
                selected={to?.uid === r.uid}
                color={colors.terracottaDark}
                onPress={() => setTo(r)}
              />
            ))}
          </View>

          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={direct ? `Escreva um recado só para ${to?.name}…` : 'Escreva um recado para o círculo…'}
            placeholderTextColor={colors.placeholder}
            multiline
            maxLength={NOTE_MAX}
            textAlignVertical="top"
            accessibilityLabel="Texto do recado"
            className="min-h-[110px] rounded-2xl border-[1.6px] border-hairline bg-field px-4 py-3 font-hanken text-[15px] text-ink"
          />
          <Text className="font-hanken text-muted text-[13px] mt-1 mb-3 self-end">
            {text.length}/{NOTE_MAX}
          </Text>

          {message ? (
            <Text accessibilityRole="alert" className="font-hanken-medium text-terracottaDark text-[14px] mb-3">
              {message}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Publicar recado"
            accessibilityState={{ disabled: !clean || busy, busy }}
            disabled={!clean || busy}
            onPress={publish}
            className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-2xl active:opacity-90"
            style={{ backgroundColor: direct ? colors.terracottaDark : colors.primary, opacity: clean && !busy ? 1 : 0.45 }}
          >
            {busy ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <MaterialIcons name="send" size={18} color={colors.onPrimary} />}
            <Text className="font-hanken-bold text-base text-onPrimary">{direct ? `Enviar para ${to?.name}` : 'Publicar'}</Text>
          </Pressable>
          <CancelButton onPress={onClose} />
        </ScrollView>
      </ModalSheet>
    </Modal>
  )
}

function Chip({ label, selected, color, onPress }: { label: string; selected: boolean; color: string; onPress: () => void }) {
  const colors = useColors()
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[44px] px-4 items-center justify-center rounded-full border-[1.6px] active:opacity-80"
      style={{ backgroundColor: selected ? color : colors.onPrimary, borderColor: selected ? color : colors.hairline }}
    >
      <Text className="font-hanken-bold text-[15px]" style={{ color: selected ? colors.onPrimary : colors.primary }}>
        {label}
      </Text>
    </Pressable>
  )
}
