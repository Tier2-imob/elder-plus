import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { callDirectly } from '../../modules/direct-call'
import { useColors } from '@/theme/theme-context'

/** Quanto tempo o botão precisa ficar pressionado para ligar (evita ligar sem querer no bolso). */
const HOLD_MS = 1500

/**
 * O botão de emergência da tela inicial: segurando-o, liga direto, sem discador, para o primeiro
 * contato de emergência cadastrado. (Versão de teste: ainda não chama o contato seguinte.)
 */
export function EmergencyCallCard({ name, phone }: { name: string; phone: string }) {
  const colors = useColors()
  const [message, setMessage] = useState<string | undefined>(undefined)
  const [pressed, setPressed] = useState(false)

  async function call() {
    setMessage(undefined)
    try {
      // O telefone é guardado só com DDD + número (10 ou 11 dígitos). Em formato internacional (+55) a
      // operadora aceita a chamada de qualquer lugar, sem depender do DDD local ou da operadora padrão.
      const result = await callDirectly(/^\d{10,11}$/.test(phone) ? `+55${phone}` : phone)
      if (result === 'denied') setMessage('Sem a permissão de ligar o botão não funciona. Permita nas configurações do aplicativo.')
      else if (result === 'unavailable') setMessage('A ligação direta não está disponível neste aparelho ou nesta versão do aplicativo.')
    } catch (e) {
      console.warn('callDirectly failed', e)
      setMessage('Não foi possível ligar. Tente de novo.')
    }
  }

  return (
    <View className="mb-7">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Emergência. Segure por um segundo e meio para ligar para ${name}`}
        delayLongPress={HOLD_MS}
        onLongPress={call}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        className="min-h-[76px] flex-row items-center gap-3 rounded-2xl px-5 py-3"
        // Estilo comum (não função): com className, o NativeWind ignora `style` em forma de função e o fundo sumia.
        style={{ backgroundColor: pressed ? colors.dangerDark : colors.danger }}
      >
        <MaterialIcons name="emergency" size={30} color={colors.onPrimary} />
        <View className="flex-1">
          <Text className="font-hanken-extrabold text-onPrimary text-lg">Emergência</Text>
          <Text className="font-hanken text-onPrimary text-[14px]">Segure para ligar para {name}</Text>
        </View>
        <MaterialIcons name="call" size={26} color={colors.onPrimary} />
      </Pressable>
      {message ? (
        <Text accessibilityRole="alert" className="font-hanken-medium text-terracottaDark text-[14px] mt-2">
          {message}
        </Text>
      ) : null}
    </View>
  )
}
