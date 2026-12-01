import { useRouter } from 'expo-router'
import { Pressable, type ViewStyle } from 'react-native'

import { Avatar } from '@/components/Avatar'
import { Logo } from '@/components/Logo'

/**
 * The top-left mark of every main screen: the profile picture and the Elder+ logo as ONE tap target
 * that opens "Minha conta". Put it at the top of a screen to make the account reachable from there.
 */
export function AccountHeaderButton({ style }: { style?: ViewStyle }) {
  const router = useRouter()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Minha conta"
      onPress={() => router.push('/account')}
      className="min-h-[48px] self-start flex-row items-center gap-2 pr-2 active:opacity-60"
      style={style}
    >
      <Avatar size={34} />
      <Logo size="sm" style={{ width: 80, height: 24 }} />
    </Pressable>
  )
}
