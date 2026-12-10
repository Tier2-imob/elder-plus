import { memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'

import { joinTime, parseWheelEntry, splitTime } from '@/services/time-input'

import { ModalSheet } from './TaskPickers'

const ITEM_H = 52
const ROWS = 5 // rows in view: the chosen one in the middle, two above and two below
const REPS = 7 // the numbers repeat this many times so the wheel never runs out (it loops)
const NAVY = '#11375C'

/**
 * Picking a time like the phone's own clock: two wheels (hours and minutes) with the chosen number in
 * the middle and its neighbours faded above and below. The wheels coast and snap to a number and loop
 * (23 → 00). Tapping the number in the middle types it: only that wheel changes. Tapping a faded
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
        <Text className="font-hanken-extrabold text-navy text-lg">{title}</Text>

        <View className="flex-row items-center mt-2" style={{ height: ITEM_H * ROWS }}>
          <Wheel label="Hora" count={24} value={hour} onChange={setHour} />
          <Text className="font-hanken-extrabold text-navy text-4xl px-1" style={{ marginTop: -4 }}>
            :
          </Text>
          <Wheel label="Minuto" count={60} value={minute} onChange={setMinute} />
        </View>

        <View className="flex-row items-center justify-between mt-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancelar"
            onPress={onClose}
            className="min-h-[48px] px-5 items-center justify-center rounded-2xl active:opacity-60"
          >
            <Text className="font-hanken-bold text-base text-muted">Cancelar</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Confirmar ${shown}`}
            onPress={() => onPick(shown)}
            className="min-h-[48px] px-6 items-center justify-center rounded-2xl bg-navy active:opacity-90"
          >
            <Text className="font-hanken-bold text-base text-white">Confirmar {shown}</Text>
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
  return (
    <Pressable
      accessible={false}
      onPress={onPress}
      style={{ height: ITEM_H, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text
        className="font-hanken-bold"
        style={{
          color: NAVY,
          fontSize: level === 0 ? 34 : 24,
          opacity: level === 0 ? 1 : level === 1 ? 0.42 : 0.2,
        }}
      >
        {text}
      </Text>
    </Pressable>
  )
})

/** One wheel of `count` numbers (0..count-1) that loops. Reports the chosen number through onChange. */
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
  const listRef = useRef<FlatList<number>>(null)
  const total = count * REPS
  const middleCycle = Math.floor(REPS / 2)
  const data = useMemo(() => Array.from({ length: total }, (_, i) => i), [total])
  const [live, setLive] = useState(middleCycle * count + value)
  const [editing, setEditing] = useState(false)
  const [typed, setTyped] = useState('')
  // The last number reported to the parent, to tell a change made by touch from one made by typing.
  const settled = useRef(value)

  // A number set from outside (typed) moves the wheel to it, the short way round from where it is.
  useEffect(() => {
    if (value === settled.current) return
    settled.current = value
    const index = Math.floor(live / count) * count + value
    listRef.current?.scrollToOffset({ offset: index * ITEM_H, animated: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new value moves the wheel
  }, [value])

  function settle(y: number) {
    const index = Math.max(0, Math.min(total - 1, Math.round(y / ITEM_H)))
    const number = index % count
    if (number !== settled.current) {
      settled.current = number
      onChange(number)
    }
    // Near the first or last repeat: jump (unseen) to the same number in the middle repeat.
    const cycle = Math.floor(index / count)
    if (cycle < 1 || cycle > REPS - 2) {
      const middle = middleCycle * count + number
      listRef.current?.scrollToOffset({ offset: middle * ITEM_H, animated: false })
      setLive(middle)
    }
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.max(0, Math.min(total - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)))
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
    const number = index % count
    settled.current = number
    onChange(number)
    listRef.current?.scrollToOffset({ offset: index * ITEM_H, animated: true })
  }

  function commitTyped() {
    setEditing(false)
    const number = parseWheelEntry(typed, count - 1)
    if (number !== null) onChange(number)
  }

  const pad = ITEM_H * Math.floor(ROWS / 2)
  const current = live % count

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: String(current).padStart(2, '0') }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const step = e.nativeEvent.actionName === 'increment' ? 1 : -1
        onChange((value + step + count) % count)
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
          backgroundColor: 'rgba(17,55,92,0.08)',
        }}
      />
      <FlatList
        ref={listRef}
        data={data}
        keyExtractor={(i) => String(i)}
        extraData={live}
        renderItem={({ item }) => (
          <Row
            text={String(item % count).padStart(2, '0')}
            level={levelOf(item, live)}
            onPress={() => pressRow(item)}
          />
        )}
        getItemLayout={(_, index) => ({ length: ITEM_H, offset: pad + ITEM_H * index, index })}
        contentContainerStyle={{ paddingVertical: pad }}
        contentOffset={{ x: 0, y: live * ITEM_H }}
        snapToInterval={ITEM_H}
        snapToAlignment="start"
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={onScrollEndDrag}
        initialNumToRender={ROWS + 4}
        windowSize={5}
        maxToRenderPerBatch={12}
        removeClippedSubviews
        nestedScrollEnabled
      />
      {editing ? (
        <View
          style={{
            position: 'absolute',
            top: pad,
            left: 8,
            right: 8,
            height: ITEM_H,
            borderRadius: 16,
            backgroundColor: '#FFFFFF',
            borderWidth: 2,
            borderColor: NAVY,
            justifyContent: 'center',
          }}
        >
          <TextInput
            autoFocus
            selectTextOnFocus
            value={typed}
            onChangeText={(text) => setTyped(text.replace(/\D/g, '').slice(0, 2))}
            placeholder={String(current).padStart(2, '0')}
            placeholderTextColor="rgba(17,55,92,0.35)"
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={2}
            onSubmitEditing={commitTyped}
            onBlur={commitTyped}
            accessibilityLabel={`Digitar ${label.toLowerCase()}`}
            className="font-hanken-bold text-center"
            style={{ fontSize: 34, color: NAVY, padding: 0 }}
          />
        </View>
      ) : null}
    </View>
  )
}
