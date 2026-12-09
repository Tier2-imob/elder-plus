import { View, type ViewStyle } from 'react-native'

import { AccountHeaderButton } from '@/components/AccountHeaderButton'

/** Height of the header row: the profile button's tap target. */
export const HEADER_ROW_HEIGHT = 48

/**
 * The top row of the main screens (Explorar, Cuidados): the profile button at a FIXED spot. Both screens
 * use this one component, so the button sits at exactly the same pixel on both and does not move when
 * the user switches tabs. The mural's floating icon is placed on the same row, on the right.
 */
export function ScreenHeader({
  topInset,
  right,
  style,
}: {
  topInset: number
  right?: React.ReactNode
  style?: ViewStyle
}) {
  return (
    <View
      style={[
        {
          paddingTop: topInset + 20,
          paddingHorizontal: 28,
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          boxSizing: 'content-box',
        },
        style,
      ]}
    >
      <View style={{ height: HEADER_ROW_HEIGHT, justifyContent: 'center' }}>
        <AccountHeaderButton />
      </View>
      {right}
    </View>
  )
}
