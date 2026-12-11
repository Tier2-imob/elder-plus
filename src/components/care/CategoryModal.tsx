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

import { CATEGORY_NAME_MAX, validateCategoryName } from '@/services/task-categories'

import { FieldError, FieldLabel, ModalSheet } from './TaskPickers'
import { CUSTOM_CATEGORY_COLORS, TASK_CATEGORIES } from './types'
import { Modal, useColors } from '@/theme/theme-context'

type Category = { id: string; label: string; color: string }

const BUILTIN_LABELS = Object.values(TASK_CATEGORIES).map((c) => c.label)

/**
 * Create or edit one of the user's task categories (a name and a color). Tapping outside the card
 * closes it without saving. Pass `category` to edit: the button then says "Salvar" and an "Excluir"
 * button appears (two taps, the second confirms); without it, the button says "Criar".
 * Mount it only while open so every opening starts clean.
 */
export function CategoryModal({
  category,
  existing,
  onClose,
  onSubmit,
  onDelete,
}: {
  category?: Category
  /** All the user's categories, to refuse a repeated name. */
  existing: Category[]
  onClose: () => void
  onSubmit: (fields: { label: string; color: string }) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const colors = useColors()
  const editing = category !== undefined
  const [label, setLabel] = useState(category?.label ?? '')
  const [color, setColor] = useState(category?.color ?? CUSTOM_CATEGORY_COLORS[0])
  const [attempted, setAttempted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)

  const nameError = validateCategoryName(label, BUILTIN_LABELS, existing, category?.id)

  async function submit() {
    if (busy) return
    setAttempted(true)
    if (nameError) return
    setBusy(true)
    setError(undefined)
    try {
      await onSubmit({ label: label.trim().replace(/\s+/g, ' '), color })
      onClose()
    } catch (e) {
      console.warn('saveCategory failed', e)
      setError('Não foi possível salvar a categoria. Verifique sua conexão e tente novamente.')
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
      console.warn('deleteCategory failed', e)
      setError('Não foi possível excluir a categoria. Verifique sua conexão e tente novamente.')
      setBusy(false)
    }
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ModalSheet onClose={onClose}>
          <Text accessibilityRole="header" className="font-hanken-extrabold text-heading text-lg mb-1">
            {editing ? 'Editar categoria' : 'Nova categoria'}
          </Text>

          <FieldLabel>Nome</FieldLabel>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="Ex: Fisioterapia"
            placeholderTextColor={colors.placeholder}
            maxLength={CATEGORY_NAME_MAX}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={submit}
            accessibilityLabel="Nome da categoria"
            accessibilityHint={attempted ? nameError : undefined}
            className={`min-h-[52px] rounded-2xl border-[1.6px] ${attempted && nameError ? 'border-terracotta' : 'border-transparent'} bg-field px-4 font-hanken-medium text-[15px] text-ink`}
          />
          <FieldError message={attempted ? nameError : undefined} />

          <FieldLabel>Cor</FieldLabel>
          <View className="flex-row items-center gap-3">
            {CUSTOM_CATEGORY_COLORS.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Cor ${c}`}
                accessibilityState={{ selected: color === c }}
                onPress={() => setColor(c)}
                hitSlop={6}
                className="w-9 h-9 rounded-full items-center justify-center active:opacity-70"
                style={{ backgroundColor: c }}
              >
                {color === c ? <MaterialIcons name="check" size={20} color={colors.onPrimary} /> : null}
              </Pressable>
            ))}
          </View>

          {error ? (
            <Text accessibilityRole="alert" className="font-hanken-medium text-terracottaDark text-[13px] text-center mt-4">
              {error}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={editing ? 'Salvar categoria' : 'Criar categoria'}
            disabled={busy}
            onPress={submit}
            className="min-h-[52px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mt-5 active:opacity-90"
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <MaterialIcons name={editing ? 'check' : 'add'} size={19} color={colors.onPrimary} />
            )}
            <Text className="font-hanken-bold text-base text-onPrimary">{editing ? 'Salvar' : 'Criar'}</Text>
          </Pressable>

          {/* Always there, so the way out is obvious: it deletes the category being edited, and in a
              new one it throws the draft away. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              editing ? (confirmDelete ? 'Confirmar exclusão da categoria' : 'Excluir categoria') : 'Descartar categoria'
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
