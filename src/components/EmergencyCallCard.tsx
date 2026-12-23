import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useRef, useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { callAndWait } from '../../modules/direct-call'
import { afterCall, isDoubleTap } from '@/services/emergency-chain'
import { useEmergencyTrigger } from '@/state/emergency-trigger'
import { useColors, useReduceMotion, useTheme } from '@/theme/theme-context'

/** Quanto tempo o botão precisa ficar pressionado para ligar (evita ligar sem querer no bolso). */
const HOLD_MS = 1500

type Contact = { name: string; phone: string }

/** O telefone é guardado só com DDD + número; em formato internacional (+55) a operadora aceita de qualquer lugar. */
const dialable = (phone: string) => (/^\d{10,11}$/.test(phone) ? `+55${phone}` : phone)

/** Pergunta se a pessoa conseguiu falar com alguém (usado depois de uma ligação longa). */
function askIfTalked(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Conseguiu falar com alguém?',
      'A ligação durou um tempo. Se ninguém atendeu de verdade (por exemplo, caiu na caixa postal), chame o próximo contato.',
      [
        { text: 'Sim, consegui', onPress: () => resolve(true) },
        { text: 'Não, ligar para o próximo', onPress: () => resolve(false) },
      ],
      { cancelable: false },
    )
  })
}

/**
 * O botão de emergência da tela inicial: segurando-o, liga direto, sem discador, para o primeiro contato
 * de emergência. Se a ligação for curta (ninguém atendeu), liga sozinho para o próximo; se for longa,
 * pergunta se a pessoa conseguiu falar com alguém. Segue até o último contato.
 */
export function EmergencyCallCard({ contacts, onTrigger }: { contacts: Contact[]; onTrigger?: () => void }) {
  const colors = useColors()
  const { contrast } = useTheme()
  const [message, setMessage] = useState<string | undefined>(undefined)
  const [status, setStatus] = useState<string | undefined>(undefined)
  const [pressed, setPressed] = useState(false)
  const running = useRef(false)
  const { trigger } = useEmergencyTrigger()
  const lastTap = useRef<number | null>(null)
  const double = trigger === 'double'
  const reduceMotion = useReduceMotion()
  // Preenchimento do botão enquanto é segurado: de 0 a 1 em HOLD_MS (linear, para casar com o tempo de segurar).
  const fill = useSharedValue(0)
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }))
  const showFill = !double && !reduceMotion
  // Cor bem diferente do fundo do botão (dangerDark é quase igual a danger): vinho no claro; no escuro de
  // alto contraste, onde o botão é rosa claro, um vermelho vivo.
  const fillColor = contrast ? '#E5483A' : '#6B1710'

  function startFill() {
    cancelAnimation(fill)
    fill.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear })
  }
  function resetFill() {
    cancelAnimation(fill)
    fill.value = withTiming(0, { duration: 180, easing: Easing.out(Easing.quad) })
  }

  // Toque duplo: o primeiro toque só avisa; o segundo, logo em seguida, liga.
  function handleTap() {
    if (!double) return
    const now = Date.now()
    if (isDoubleTap(lastTap.current, now)) {
      lastTap.current = null
      void run()
    } else {
      lastTap.current = now
    }
  }

  async function run() {
    if (running.current || contacts.length === 0) return
    running.current = true
    setMessage(undefined)
    // Avisa o círculo (notificação) assim que o botão é acionado; se falhar, a ligação segue normalmente.
    try {
      onTrigger?.()
    } catch (e) {
      console.warn('emergency notify failed', e)
    }
    try {
      for (let i = 0; i < contacts.length; i++) {
        const contact = contacts[i]
        const hasNext = i < contacts.length - 1
        setStatus('Ligando…')
        const outcome = await callAndWait(dialable(contact.phone))

        if (outcome.status === 'denied') {
          setMessage('Sem a permissão de ligar o botão não funciona. Permita nas configurações do aplicativo.')
          return
        }
        if (outcome.status === 'unavailable') {
          setMessage('A ligação direta não está disponível neste aparelho ou nesta versão do aplicativo.')
          return
        }
        if (outcome.status === 'unknown') {
          if (hasNext) {
            setMessage('Para chamar os próximos contatos sozinho, permita ao aplicativo acompanhar as ligações nas configurações.')
          }
          return
        }

        const next = afterCall(outcome.seconds, hasNext)
        if (next === 'finish') return
        if (next === 'ask' && (await askIfTalked())) return
      }
    } catch (e) {
      console.warn('emergency call failed', e)
      setMessage('Não foi possível ligar. Tente de novo.')
    } finally {
      running.current = false
      setStatus(undefined)
    }
  }

  const first = contacts[0]
  if (!first) return null

  return (
    <View className="mb-7">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          double ? 'Emergência. Toque duas vezes rápido para ligar' : 'Emergência. Segure por um segundo e meio para ligar'
        }
        delayLongPress={HOLD_MS}
        onLongPress={double ? undefined : run}
        onPress={handleTap}
        onPressIn={() => {
          setPressed(true)
          if (showFill) startFill()
        }}
        onPressOut={() => {
          setPressed(false)
          if (showFill) resetFill()
        }}
        className="min-h-[76px] flex-row items-center gap-3 rounded-2xl px-5 py-3 overflow-hidden"
        // Estilo comum (não função): com className, o NativeWind ignora `style` em forma de função e o fundo sumia.
        style={{ backgroundColor: pressed && !showFill ? colors.dangerDark : colors.danger }}
      >
        {showFill ? (
          <Animated.View
            pointerEvents="none"
            style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: fillColor }, fillStyle]}
          >
            {/* Linha na frente do preenchimento: mostra até onde já foi. */}
            <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 4, backgroundColor: colors.onPrimary, opacity: 0.85 }} />
          </Animated.View>
        ) : null}
        <MaterialIcons name="emergency" size={30} color={colors.onPrimary} />
        <View className="flex-1">
          <Text className="font-hanken-extrabold text-onPrimary text-lg">Emergência</Text>
          <Text className="font-hanken text-onPrimary text-[14px]">
            {status ?? (double ? 'Toque duas vezes rápido para ligar' : 'Segure para ligar')}
          </Text>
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
