import { ScrollView, View } from 'react-native'

import { NotesBoard } from '@/components/care/NotesBoard'
import { ScreenHeader } from '@/components/ScreenHeader'

/** A aba do mural de recados: o cabeçalho de sempre (perfil) e o mural do círculo. */
export function MuralScreen({ topInset, bottomInset }: { topInset: number; bottomInset: number }) {
  return (
    <View className="flex-1 bg-page">
      <ScreenHeader topInset={topInset} style={{ marginBottom: 10 }} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: bottomInset + 116 }}
      >
        <NotesBoard />
      </ScrollView>
    </View>
  )
}
