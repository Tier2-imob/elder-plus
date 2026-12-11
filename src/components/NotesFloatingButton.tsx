import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import {
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CountBadge, NotesBoard } from '@/components/care/NotesBoard'
import { useCircleNotes, useHasMural } from '@/state/circle-notes-context'
import { Modal, useColors } from '@/theme/theme-context'

/**
 * The mural's floating icon: top-right, level with the "Minha conta" button on the left, on every main
 * screen. It carries the count of new notes and opens the mural full screen. Hidden while the user has
 * no active circle (there is no mural then).
 */
export function NotesFloatingButton() {
  const colors = useColors()
  const hasMural = useHasMural()
  const insets = useSafeAreaInsets()
  const { unread } = useCircleNotes()
  const [open, setOpen] = useState(false)

  if (!hasMural) return null
  return (
    <>
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 20, right: 28 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unread.total > 0 ? `Mural de recados, ${unread.total} novos` : 'Mural de recados'}
          onPress={() => setOpen(true)}
          className="w-12 h-12 items-center justify-center rounded-full bg-primary active:opacity-85"
          style={{ elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }}
        >
          <MaterialIcons name="forum" size={22} color={colors.onPrimary} />
        </Pressable>
        {unread.total > 0 ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: -6, right: -6 }}>
            <CountBadge count={unread.total} label={`${unread.total} recados novos`} />
          </View>
        ) : null}
      </View>

      {open ? <MuralModal onClose={() => setOpen(false)} topInset={insets.top} /> : null}
    </>
  )
}

function MuralModal({ onClose, topInset }: { onClose: () => void; topInset: number }) {
  const colors = useColors()
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <View className="flex-1 bg-page" style={{ paddingTop: topInset + 12 }}>
        <View className="flex-row justify-end px-5 pb-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fechar o mural"
            onPress={onClose}
            className="min-h-[48px] px-3 flex-row items-center gap-1.5 active:opacity-60"
          >
            <MaterialIcons name="close" size={22} color={colors.heading} />
            <Text className="font-hanken-bold text-heading text-base">Fechar</Text>
          </Pressable>
        </View>
        <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 48 }}>
          <NotesBoard title="Mural" />
        </ScrollView>
      </View>
    </Modal>
  )
}
