import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { MONTH_NAMES, WEEKDAY_INITIALS, monthGrid, parseDateKey } from '@/services/week'
import { useColors } from '@/theme/theme-context'

/**
 * A month calendar for picking a day of the current year. `today` ("YYYY-MM-DD") fixes the year (the
 * months January to December of that year can be browsed) and days before it are not selectable.
 */
export function DatePicker({
  today,
  selected,
  onSelect,
}: {
  today: string
  selected: string
  onSelect: (dayKey: string) => void
}) {
  const colors = useColors()
  const todayDate = parseDateKey(today) ?? new Date()
  const year = todayDate.getFullYear()
  const [month, setMonth] = useState(() => (parseDateKey(selected) ?? todayDate).getMonth())
  const cells = monthGrid(year, month)

  return (
    <View className="rounded-2xl border border-hairline px-2 py-1.5" style={{ backgroundColor: colors.tint(0.03) }}>
      <View className="flex-row items-center justify-between mb-0.5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mês anterior"
          disabled={month === 0}
          onPress={() => setMonth(month - 1)}
          hitSlop={8}
          className="w-8 h-8 items-center justify-center rounded-full active:opacity-60"
          style={{ opacity: month === 0 ? 0.3 : 1 }}
        >
          <MaterialIcons name="chevron-left" size={24} color={colors.heading} />
        </Pressable>
        <Text accessibilityRole="header" className="font-hanken-bold text-heading text-base">
          {MONTH_NAMES[month]} {year}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Próximo mês"
          disabled={month === 11}
          onPress={() => setMonth(month + 1)}
          hitSlop={8}
          className="w-8 h-8 items-center justify-center rounded-full active:opacity-60"
          style={{ opacity: month === 11 ? 0.3 : 1 }}
        >
          <MaterialIcons name="chevron-right" size={24} color={colors.heading} />
        </Pressable>
      </View>

      <View className="flex-row">
        {WEEKDAY_INITIALS.map((initial, i) => (
          <Text key={i} className="flex-1 text-center font-hanken-medium text-muted text-xs">
            {initial}
          </Text>
        ))}
      </View>

      <View className="flex-row flex-wrap">
        {cells.map((key, i) => {
          if (!key) return <View key={`blank-${i}`} style={{ width: `${100 / 7}%`, height: 32 }} />
          const day = Number(key.slice(8))
          const isSelected = key === selected
          const isToday = key === today
          const past = key < today
          return (
            <View key={key} style={{ width: `${100 / 7}%`, height: 32 }} className="items-center justify-center">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${day} de ${MONTH_NAMES[month]}${isToday ? ', hoje' : ''}`}
                accessibilityState={{ selected: isSelected, disabled: past }}
                disabled={past}
                onPress={() => onSelect(key)}
                className="w-[30px] h-[30px] rounded-full items-center justify-center active:opacity-70"
                style={{
                  backgroundColor: isSelected ? colors.heading : 'transparent',
                  borderWidth: isToday && !isSelected ? 1.4 : 0,
                  borderColor: colors.terracotta,
                }}
              >
                <Text
                  className="font-hanken-bold text-[15px]"
                  style={{ color: isSelected ? colors.onPrimary : past ? colors.faint : colors.heading }}
                >
                  {day}
                </Text>
              </Pressable>
            </View>
          )
        })}
      </View>
    </View>
  )
}
