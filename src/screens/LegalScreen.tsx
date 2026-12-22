import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { ScrollView, Text, View } from 'react-native'

import { AccountSubHeader } from '@/components/AccountSubHeader'
import { TERMS_VERSION } from '@/constants/constants'
import { LEGAL_IS_DRAFT } from '@/legal/company.ts'
import type { LegalDoc } from '@/legal/types.ts'
import { useColors } from '@/theme/theme-context'

/** Mostra um texto legal (Termos de Uso ou Política de Privacidade), com rolagem. */
export function LegalScreen({ doc, topInset = 0, onBack }: { doc: LegalDoc; topInset?: number; onBack: () => void }) {
  const colors = useColors()
  return (
    <View className="flex-1 bg-page">
      <ScrollView contentContainerStyle={{ paddingTop: topInset + 16, paddingHorizontal: 24, paddingBottom: 40 }}>
        <AccountSubHeader title={doc.title} onBack={onBack} />

        {LEGAL_IS_DRAFT ? (
          <View
            className="flex-row items-start gap-3 rounded-2xl px-4 py-3 mb-5"
            style={{ backgroundColor: colors.tint(0.06) }}
            accessibilityRole="alert"
          >
            <MaterialIcons name="info-outline" size={20} color={colors.heading} style={{ marginTop: 1 }} />
            <Text className="flex-1 font-hanken text-heading text-[14px] leading-[20px]">
              Versão de testes. Este texto está em revisão jurídica e os dados da empresa ainda serão preenchidos.
            </Text>
          </View>
        ) : null}

        <Text className="font-hanken text-muted text-[13px] mb-2">Versão {TERMS_VERSION}</Text>
        <Text className="font-hanken text-heading text-[16px] leading-[24px] mb-6">{doc.intro}</Text>

        {doc.sections.map((section) => (
          <View key={section.title} className="mb-6">
            <Text accessibilityRole="header" className="font-hanken-extrabold text-heading text-[18px] leading-[24px] mb-2">
              {section.title}
            </Text>
            {section.paragraphs?.map((p, i) => (
              <Text key={`p${i}`} className="font-hanken text-heading text-[15px] leading-[23px] mb-2">
                {p}
              </Text>
            ))}
            {section.bullets?.map((b, i) => (
              <View key={`b${i}`} className="flex-row gap-2.5 mb-1.5 pr-2">
                <Text className="font-hanken text-heading text-[15px] leading-[23px]">{'•'}</Text>
                <Text className="flex-1 font-hanken text-heading text-[15px] leading-[23px]">{b}</Text>
              </View>
            ))}
            {section.after?.map((p, i) => (
              <Text key={`a${i}`} className="font-hanken text-heading text-[15px] leading-[23px] mt-1.5">
                {p}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  )
}
