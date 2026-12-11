import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'

import { FieldError, FieldLabel, ModalSheet } from '@/components/care/TaskPickers'
import { isDuplicatePhone } from '@/services/emergency-contacts'
import { formatPhone, maskInput, maskPhone, parsePhone } from '@/services/person-data'
import { Modal, useColors } from '@/theme/theme-context'

type Contact = { id: string; name: string; phone: string; relation: string }

/**
 * Register or edit an emergency contact: name, phone and, if wanted, how the person is related.
 * Tapping outside the card closes it without saving. Pass `contact` to edit: the button then says
 * "Salvar" and the red button deletes the contact (two taps, the second confirms); in a new contact
 * the red button just throws the draft away. Mount it only while open so every opening starts clean.
 */
export function EmergencyContactModal({
  contact,
  existing,
  onClose,
  onSubmit,
  onDelete,
}: {
  contact?: Contact
  /** All the account's contacts, to refuse the same phone twice. */
  existing: Contact[]
  onClose: () => void
  /** `phone` is digits only. Rejects on failure. */
  onSubmit: (fields: { name: string; phone: string; relation: string }) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const colors = useColors()
  const editing = contact !== undefined
  const [name, setName] = useState(contact?.name ?? '')
  const [phone, setPhone] = useState(contact ? formatPhone(contact.phone) : '')
  const [relation, setRelation] = useState(contact?.relation ?? '')
  const [attempted, setAttempted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)

  const parsed = parsePhone(phone)
  const phoneError = parsed.error
    ? parsed.error
    : parsed.value == null
      ? 'Digite o telefone com DDD. Ex: (11) 91234-5678.'
      : isDuplicatePhone(parsed.value, existing, contact?.id)
        ? 'Este telefone já está nos seus contatos.'
        : undefined
  const nameError = name.trim().length >= 2 ? undefined : 'Digite o nome, com pelo menos 2 letras.'

  async function submit() {
    if (busy) return
    setAttempted(true)
    if (nameError || phoneError || !parsed.value) return
    setBusy(true)
    setError(undefined)
    try {
      await onSubmit({ name, phone: parsed.value, relation })
      onClose()
    } catch (e) {
      console.warn('saveEmergencyContact failed', e)
      setError('Não foi possível salvar o contato. Verifique sua conexão e tente novamente.')
      setBusy(false)
    }
  }

  async function remove() {
    if (!onDelete || busy) return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      await onDelete()
      onClose()
    } catch (e) {
      console.warn('deleteEmergencyContact failed', e)
      setError('Não foi possível excluir o contato. Verifique sua conexão e tente novamente.')
      setBusy(false)
    }
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ModalSheet onClose={onClose}>
          <View className="flex-row items-center gap-2">
            <MaterialIcons name="emergency" size={22} color={colors.danger} />
            <Text accessibilityRole="header" className="font-hanken-extrabold text-heading text-lg">
              {editing ? 'Editar contato de emergência' : 'Novo contato de emergência'}
            </Text>
          </View>

          <FieldLabel>Nome</FieldLabel>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Ex: Ana Souza"
            placeholderTextColor={colors.placeholder}
            autoFocus
            accessibilityLabel="Nome do contato"
            accessibilityHint={attempted ? nameError : undefined}
            className={`min-h-[52px] rounded-2xl border-[1.6px] ${attempted && nameError ? 'border-terracotta' : 'border-transparent'} bg-field px-4 font-hanken-medium text-[15px] text-ink`}
          />
          <FieldError message={attempted ? nameError : undefined} />

          <FieldLabel>Telefone</FieldLabel>
          <TextInput
            value={phone}
            onChangeText={(text) => setPhone((prev) => maskInput(prev, text, maskPhone))}
            placeholder="(11) 91234-5678"
            placeholderTextColor={colors.placeholder}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            accessibilityLabel="Telefone do contato, com DDD"
            accessibilityHint={attempted ? phoneError : undefined}
            className={`min-h-[52px] rounded-2xl border-[1.6px] ${attempted && phoneError ? 'border-terracotta' : 'border-transparent'} bg-field px-4 font-hanken-medium text-[15px] text-ink`}
          />
          <FieldError message={attempted ? phoneError : undefined} />

          <FieldLabel optional>Quem é a pessoa</FieldLabel>
          <TextInput
            value={relation}
            onChangeText={setRelation}
            placeholder="Ex: Filha, vizinho, médico"
            placeholderTextColor={colors.placeholder}
            maxLength={30}
            returnKeyType="done"
            onSubmitEditing={submit}
            accessibilityLabel="Quem é a pessoa (opcional)"
            className="min-h-[52px] rounded-2xl border-[1.6px] border-transparent bg-field px-4 font-hanken-medium text-[15px] text-ink"
          />

          {error ? (
            <Text accessibilityRole="alert" className="font-hanken-medium text-terracottaDark text-[13px] text-center mt-4">
              {error}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={editing ? 'Salvar contato' : 'Cadastrar contato'}
            disabled={busy}
            onPress={submit}
            className="min-h-[52px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mt-5 active:opacity-90"
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <MaterialIcons name={editing ? 'check' : 'add'} size={19} color={colors.onPrimary} />
            )}
            <Text className="font-hanken-bold text-base text-onPrimary">{editing ? 'Salvar' : 'Cadastrar'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              editing ? (confirmDelete ? 'Confirmar exclusão do contato' : 'Excluir contato') : 'Descartar contato'
            }
            disabled={busy}
            onPress={editing ? remove : onClose}
            className="min-h-[48px] flex-row items-center justify-center gap-2 mt-3 rounded-2xl active:opacity-70"
            style={{ backgroundColor: colors.dangerTint(0.08) }}
          >
            <MaterialIcons name="delete-outline" size={19} color={colors.danger} />
            <Text className="font-hanken-bold text-sm" style={{ color: colors.danger }}>
              {editing ? (confirmDelete ? 'Toque de novo para confirmar a exclusão' : 'Excluir') : 'Descartar'}
            </Text>
          </Pressable>
        </ModalSheet>
      </KeyboardAvoidingView>
    </Modal>
  )
}
