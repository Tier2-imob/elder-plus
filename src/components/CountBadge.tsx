import { Text, View } from 'react-native'

/** A bolinha com o número de novidades; some quando é zero. */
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
