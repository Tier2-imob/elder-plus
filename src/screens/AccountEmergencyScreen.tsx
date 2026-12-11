import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'

import { AccountSubHeader } from '@/components/AccountSubHeader'
import { EmergencyContactModal } from '@/components/EmergencyContactModal'
import { MAX_EMERGENCY_CONTACTS, canAddContact } from '@/services/emergency-contacts'
import { formatPhone } from '@/services/person-data'
import { useColors } from '@/theme/theme-context'

type Contact = { id: string; name: string; phone: string; relation: string }
type Fields = { name: string; phone: string; relation: string }

/** "Contato de emergência": the account's contacts, to register, edit or delete. */
export function AccountEmergencyScreen({
  contacts,
  topInset = 0,
  onCreate,
  onUpdate,
  onDelete,
  onBack,
}: {
  contacts: Contact[]
  topInset?: number
  /** Create/update/delete reject on failure so the form can show the error. */
  onCreate: (fields: Fields) => Promise<void>
  onUpdate: (id: string, fields: Fields) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onBack: () => void
}) {
  const colors = useColors()
  // 'new' = create form; a contact = edit form for it; null = closed.
  const [form, setForm] = useState<Contact | 'new' | null>(null)
  const canAdd = canAddContact(contacts.length)

  return (
    <View className="flex-1 bg-page">
      <ScrollView contentContainerStyle={{ paddingTop: topInset + 16, paddingHorizontal: 24, paddingBottom: 32 }}>
        <AccountSubHeader
          title="Contato de emergência"
          description={`Quem chamar em caso de urgência. Você pode cadastrar até ${MAX_EMERGENCY_CONTACTS} contatos.`}
          onBack={onBack}
        />

        {contacts.length === 0 ? (
          <Text className="font-hanken text-muted text-[15px] mb-4">Você ainda não cadastrou nenhum contato.</Text>
        ) : (
          contacts.map((contact) => (
            <View
              key={contact.id}
              className="flex-row items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3 mb-2"
              style={{ minHeight: 68 }}
            >
              <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: colors.dangerTint(0.1) }}>
                <MaterialIcons name="emergency" size={20} color={colors.danger} />
              </View>
              <View className="flex-1">
                <Text className="font-hanken-bold text-heading text-[16px]" numberOfLines={1}>
                  {contact.name}
                </Text>
                <Text className="font-hanken text-[14px]" style={{ color: colors.muted }} numberOfLines={1}>
                  {formatPhone(contact.phone)}
                  {contact.relation ? ` · ${contact.relation}` : ''}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Editar o contato ${contact.name}`}
                onPress={() => setForm(contact)}
                hitSlop={8}
                className="w-11 h-11 items-center justify-center rounded-full active:opacity-60"
              >
                <MaterialIcons name="edit" size={20} color={colors.heading} />
              </Pressable>
            </View>
          ))
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cadastrar um contato de emergência"
          accessibilityState={{ disabled: !canAdd }}
          disabled={!canAdd}
          onPress={() => setForm('new')}
          className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl border border-dashed mt-2 active:opacity-70"
          style={{ borderColor: colors.primary, backgroundColor: colors.tint(0.04), opacity: canAdd ? 1 : 0.5 }}
        >
          <MaterialIcons name="add" size={20} color={colors.heading} />
          <Text className="font-hanken-bold text-base text-heading">Adicionar contato</Text>
        </Pressable>
        {!canAdd ? (
          <Text className="font-hanken text-muted text-[13px] text-center mt-2">
            Você chegou ao limite de {MAX_EMERGENCY_CONTACTS} contatos. Exclua um para cadastrar outro.
          </Text>
        ) : null}
      </ScrollView>

      {form === 'new' ? (
        <EmergencyContactModal existing={contacts} onClose={() => setForm(null)} onSubmit={onCreate} />
      ) : form ? (
        <EmergencyContactModal
          contact={form}
          existing={contacts}
          onClose={() => setForm(null)}
          onSubmit={(fields) => onUpdate(form.id, fields)}
          onDelete={() => onDelete(form.id)}
        />
      ) : null}
    </View>
  )
}
