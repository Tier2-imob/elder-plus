import { memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'

import { joinTime, parseWheelEntry, splitTime } from '@/services/time-input'

import { ModalSheet } from './TaskPickers'
import { Modal, useColors } from '@/theme/theme-context'

const ITEM_H = 52
const ROWS = 5 // rows in view: the chosen one in the middle, two above and two below

/**
 * Picking a time like the phone's own clock: two wheels (hours and minutes) with the chosen number in
 * the middle and its neighbours faded above and below. The wheels coast and snap to a number, and stop
 * at their ends (00 and 23 for hours, 00 and 59 for minutes). Tapping the number in the middle types it: only that wheel changes. Tapping a faded
 * number brings it to the middle. `initial` is the time already chosen ("HH:MM"); with none, now.
 */
export function TimePickerModal({
  title = 'Escolher horário',
  initial,
  onPick,
  onClose,
}: {
  title?: string
  initial?: string | null
  onPick: (time: string) => void
  onClose: () => void
}) {
  const [start] = useState(() => {
    const given = splitTime(initial)
    if (given) return given
    const now = new Date()
    return { hour: now.getHours(), minute: now.getMinutes() }
  })
  const [hour, setHour] = useState(start.hour)
  const [minute, setMinute] = useState(start.minute)
  const shown = joinTime(hour, minute)

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <ModalSheet onClose={onClose} maxHeight="92%">
        <Text className="font-hanken-extrabold text-heading text-lg">{title}</Text>

        <View className="flex-row items-center mt-2" style={{ height: ITEM_H * ROWS }}>
          <Wheel label="Hora" count={24} value={hour} onChange={setHour} />
          <Text className="font-hanken-extrabold text-heading text-4xl px-1" style={{ marginTop: -4 }}>
            :
          </Text>
          <Wheel label="Minuto" count={60} value={minute} onChange={setMinute} />
        </View>

        <View className="flex-row items-center gap-3 mt-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancelar"
            onPress={onClose}
            className="flex-1 min-h-[48px] items-center justify-center rounded-2xl bg-terracotta active:opacity-80"
          >
            <Text className="font-hanken-bold text-base text-onPrimary">Cancelar</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Confirmar ${shown}`}
            onPress={() => onPick(shown)}
            className="flex-1 min-h-[48px] items-center justify-center rounded-2xl bg-primary active:opacity-90"
          >
            <Text className="font-hanken-bold text-base text-onPrimary">Confirmar</Text>
          </Pressable>
        </View>
      </ModalSheet>
    </Modal>
  )
}

/** How far a row is from the middle one: 0 chosen, 1 next to it, 2 farther. */
const levelOf = (index: number, live: number) => Math.min(2, Math.abs(index - live))

const Row = memo(function Row({
  text,
  level,
  onPress,
}: {
  text: string
  level: number
  onPress: () => void
}) {
  const colors = useColors()
  return (
    <Pressable
      accessible={false}
      onPress={onPress}
      style={{ height: ITEM_H, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text
        className="font-hanken-bold"
        style={{
          color: colors.heading,
          fontSize: level === 0 ? 34 : 24,
          opacity: level === 0 ? 1 : level === 1 ? 0.42 : 0.2,
        }}
      >
        {text}
      </Text>
    </Pressable>
  )
})

/** One wheel of `count` numbers (0..count-1). Reports the chosen number through onChange. */
function Wheel({
  label,
  count,
  value,
  onChange,
}: {
  label: string
  count: number
  value: number
  onChange: (value: number) => void
}) {
  const colors = useColors()
  const listRef = useRef<FlatList<number>>(null)
  const data = useMemo(() => Array.from({ length: count }, (_, i) => i), [count])
  // Every spot the wheel can rest on: the number i is in the middle when the scroll is at i * ITEM_H.
  const offsets = useMemo(() => data.map((i) => i * ITEM_H), [data])
  const [live, setLive] = useState(value)
  const [editing, setEditing] = useState(false)
  const [typed, setTyped] = useState('')
  // The last number reported to the parent, to tell a change made by touch from one made by typing.
  const settled = useRef(value)

  // A number set from outside (typed) moves the wheel to it.
  useEffect(() => {
    if (value === settled.current) return
    settled.current = value
    listRef.current?.scrollToOffset({ offset: value * ITEM_H, animated: true })
  }, [value])

  const clamp = (index: number) => Math.max(0, Math.min(count - 1, index))

  function settle(y: number) {
    const index = clamp(Math.round(y / ITEM_H))
    // Whatever the platform's snapping left, put the number exactly in the middle.
    if (Math.abs(y - index * ITEM_H) > 0.5) {
      listRef.current?.scrollToOffset({ offset: index * ITEM_H, animated: true })
    }
    if (index !== settled.current) {
      settled.current = index
      onChange(index)
    }
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = clamp(Math.round(e.nativeEvent.contentOffset.y / ITEM_H))
    if (index !== live) setLive(index)
  }

  function onScrollEndDrag(e: NativeSyntheticEvent<NativeScrollEvent>) {
    // Without a fling no momentum follows (iOS), so this is already where it stops.
    const v = e.nativeEvent.velocity?.y
    if (v !== undefined && Math.abs(v) < 0.05) settle(e.nativeEvent.contentOffset.y)
  }

  function pressRow(index: number) {
    if (index === live) {
      setTyped('')
      setEditing(true)
      return
    }
    settled.current = index
    onChange(index)
    listRef.current?.scrollToOffset({ offset: index * ITEM_H, animated: true })
  }

  function commitTyped() {
    setEditing(false)
    const number = parseWheelEntry(typed, count - 1)
    if (number !== null) onChange(number)
  }

  const pad = ITEM_H * Math.floor(ROWS / 2)

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: String(value).padStart(2, '0') }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const step = e.nativeEvent.actionName === 'increment' ? 1 : -1
        onChange(clamp(value + step))
      }}
      style={{ flex: 1, height: ITEM_H * ROWS }}
    >
      {/* The band behind the chosen number. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: pad,
          left: 8,
          right: 8,
          height: ITEM_H,
          borderRadius: 16,
          backgroundColor: colors.tint(0.08),
        }}
      />
      <FlatList
        ref={listRef}
        data={data}
        keyExtractor={(i) => String(i)}
        extraData={live}
        renderItem={({ item }) => (
          <Row text={String(item).padStart(2, '0')} level={levelOf(item, live)} onPress={() => pressRow(item)} />
        )}
        getItemLayout={(_, index) => ({ length: ITEM_H, offset: pad + ITEM_H * index, index })}
        contentContainerStyle={{ paddingVertical: pad }}
        contentOffset={{ x: 0, y: value * ITEM_H }}
        snapToOffsets={offsets}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={onScrollEndDrag}
        initialNumToRender={ROWS + 4}
        windowSize={5}
        nestedScrollEnabled
      />
      {editing ? (
        <TypingBox
          top={pad}
          label={label}
          typed={typed}
          placeholder={String(value).padStart(2, '0')}
          onChange={(text) => setTyped(text.replace(/\D/g, '').slice(0, 2))}
          onDone={commitTyped}
        />
      ) : null}
    </View>
  )
}

/**
 * O campo de digitação de uma coluna. O que aparece na tela (os dígitos e o cursor) é desenhado por nós;
 * o campo de texto de verdade fica invisível por cima, só para receber o teclado. Assim uma tecla que o
 * campo recusa (",", ".", "-", espaço) não mexe em nada do que se vê: o cursor do sistema, que nesses
 * casos ia parar na ponta do campo, nunca aparece.
 */
function TypingBox({
  top,
  label,
  typed,
  placeholder,
  onChange,
  onDone,
}: {
  top: number
  label: string
  typed: string
  placeholder: string
  onChange: (text: string) => void
  onDone: () => void
}) {
  const colors = useColors()
  const [caretOn, setCaretOn] = useState(true)
  useEffect(() => {
    const timer = setInterval(() => setCaretOn((on) => !on), 530)
    return () => clearInterval(timer)
  }, [])

  return (
    <View
      style={{
        position: 'absolute',
        top,
        left: 8,
        right: 8,
        height: ITEM_H,
        borderRadius: 16,
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderColor: colors.heading,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
      }}
    >
      <Text
        className="font-hanken-bold"
        style={{ fontSize: 34, color: typed ? colors.heading : colors.tint(0.35) }}
      >
        {typed || placeholder}
      </Text>
      <View
        style={{ width: 2, height: 34, marginLeft: 2, backgroundColor: colors.heading, opacity: caretOn ? 1 : 0 }}
      />
      <TextInput
        autoFocus
        caretHidden
        value={typed}
        onChangeText={onChange}
        keyboardType="number-pad"
        autoCorrect={false}
        returnKeyType="done"
        maxLength={2}
        onSubmitEditing={onDone}
        onBlur={onDone}
        accessibilityLabel={`Digitar ${label.toLowerCase()}`}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0 }}
      />
    </View>
  )
}
