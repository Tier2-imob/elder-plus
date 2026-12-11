import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Image } from 'expo-image'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { choosePhoto } from '@/components/photo-chooser'
import { CARD_PRESET } from '@/services/photos'
import { Modal, useColors } from '@/theme/theme-context'

/** Uma foto da carteirinha (frente ou verso): vazia mostra "Adicionar"; com foto, toque para ampliar. */
function Slot({
  label,
  photo,
  onChange,
}: {
  label: string
  photo: string | undefined
  onChange: (photo: string | null) => void
}) {
  const colors = useColors()
  const [viewing, setViewing] = useState(false)

  function change() {
    choosePhoto({ title: `Foto do ${label.toLowerCase()}`, preset: CARD_PRESET, hasPhoto: !!photo, onChange })
  }

  return (
    <View className="flex-1">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={photo ? `Ver foto do ${label.toLowerCase()} da carteirinha` : `Adicionar foto do ${label.toLowerCase()} da carteirinha`}
        onPress={photo ? () => setViewing(true) : change}
        className="h-[96px] rounded-2xl border-[1.6px] border-hairline bg-field items-center justify-center overflow-hidden active:opacity-80"
      >
        {photo ? (
          <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : (
          <View className="items-center gap-1">
            <MaterialIcons name="add-a-photo" size={24} color={colors.heading} />
            <Text className="font-hanken-medium text-ink text-[13px]">{label}</Text>
          </View>
        )}
      </Pressable>
      {photo ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Trocar ou remover a foto do ${label.toLowerCase()}`}
          onPress={change}
          className="items-center py-2 active:opacity-70"
        >
          <Text className="font-hanken-bold text-heading text-[13px]">{label} · Trocar</Text>
        </Pressable>
      ) : null}

      {viewing && photo ? (
        <Modal transparent visible animationType="fade" onRequestClose={() => setViewing(false)}>
          <View className="flex-1 justify-center px-4" style={{ backgroundColor: 'rgba(0,0,0,0.9)' }}>
            <Image source={{ uri: photo }} style={{ width: '100%', aspectRatio: 1.4 }} contentFit="contain" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar foto"
              onPress={() => setViewing(false)}
              className="min-h-[52px] rounded-2xl items-center justify-center bg-primary mt-6 active:opacity-90"
            >
              <Text className="font-hanken-bold text-base text-onPrimary">Fechar</Text>
            </Pressable>
          </View>
        </Modal>
      ) : null}
    </View>
  )
}

/** Foto da frente e do verso da carteirinha, lado a lado. */
export function CardPhotos({
  front,
  back,
  onFront,
  onBack,
}: {
  front: string | undefined
  back: string | undefined
  onFront: (photo: string | null) => void
  onBack: (photo: string | null) => void
}) {
  return (
    <View className="flex-row gap-3">
      <Slot label="Frente" photo={front || undefined} onChange={onFront} />
      <Slot label="Verso" photo={back || undefined} onChange={onBack} />
    </View>
  )
}
