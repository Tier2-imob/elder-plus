import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Keyboard, Pressable, Text, TextInput, View } from 'react-native'

import { searchEntries, type SearchCapabilities, type SearchEntry } from '@/services/search'
import { useColors } from '@/theme/theme-context'

/**
 * A busca do card de boas-vindas: digita e aparecem os atalhos (telas e ações) que combinam; tocar
 * num deles leva até lá. Vive dentro do card azul, então usa as cores "sobre o primário".
 */
export function SearchBox({
  can,
  onSelect,
}: {
  can: SearchCapabilities
  onSelect: (entry: SearchEntry) => void
}) {
  const colors = useColors()
  const [text, setText] = useState('')
  const results = searchEntries(text, can)
  const searching = text.trim().length > 0

  function choose(entry: SearchEntry) {
    Keyboard.dismiss()
    setText('')
    onSelect(entry)
  }

  return (
    <View>
      <View className="flex-row items-center gap-2.5 rounded-2xl bg-onPrimary/10 px-4">
        <MaterialIcons name="search" size={20} color={colors.alpha(colors.onPrimary, 0.7)} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Buscar telas e ações…"
          placeholderTextColor={colors.alpha(colors.onPrimary, 0.6)}
          accessibilityLabel="Buscar telas e ações do aplicativo"
          returnKeyType="search"
          autoCorrect={false}
          className="flex-1 min-h-[52px] font-hanken text-onPrimary text-[15px]"
        />
        {searching ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Limpar a busca"
            onPress={() => setText('')}
            hitSlop={10}
            className="active:opacity-60"
          >
            <MaterialIcons name="close" size={20} color={colors.alpha(colors.onPrimary, 0.8)} />
          </Pressable>
        ) : null}
      </View>

      {searching ? (
        results.length > 0 ? (
          <View className="mt-3 gap-2" accessibilityLiveRegion="polite">
            {results.map((entry) => (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                accessibilityLabel={`${entry.title}. ${entry.hint}`}
                onPress={() => choose(entry)}
                className="min-h-[56px] flex-row items-center gap-3 rounded-2xl bg-onPrimary/10 px-4 py-2.5 active:opacity-70"
              >
                <MaterialIcons name={entry.icon as never} size={22} color={colors.onPrimary} />
                <View className="flex-1">
                  <Text className="font-hanken-bold text-onPrimary text-[15px]">{entry.title}</Text>
                  <Text className="font-hanken text-onPrimary/70 text-[13px]" numberOfLines={1}>
                    {entry.hint}
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color={colors.alpha(colors.onPrimary, 0.7)} />
              </Pressable>
            ))}
          </View>
        ) : (
          <Text accessibilityLiveRegion="polite" className="font-hanken text-onPrimary/80 text-[14px] mt-3 px-1">
            Nada encontrado. Tente outra palavra, como saúde, tarefa ou conta.
          </Text>
        )
      ) : null}
    </View>
  )
}
