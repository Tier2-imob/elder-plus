import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { SheetCard } from '@/components/sheet-motion'
import * as DocumentPicker from 'expo-document-picker'
import { useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

import { limitMessageOf } from '@/services/circle-limits'
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_TYPES,
  detectDocumentType,
  formatSize,
  hasDocumentErrors,
  parseDocDate,
  validateDocument,
  type DocumentCategory,
  type DocumentFields,
} from '@/services/documents'
import type { DocumentDoc } from '@/services/firebase/documents'
import { formatBirthDate, maskBirthDate, maskInput } from '@/services/person-data'
import { pickDocumentImage, type PhotoSource } from '@/services/photos'
import { Modal, useColors } from '@/theme/theme-context'

import { CancelButton, Chip, FieldError, FieldLabel } from './TaskPickers'

const INPUT_CLASS =
  'min-h-[52px] rounded-2xl border-[1.6px] bg-field px-4 font-hanken-medium text-[15px] text-ink border-hairline'

type PickedFile = { uri: string; fileName: string; size: number; contentType: string | null }

/**
 * Enviar ou editar um documento do prontuário. Novo: escolhe o arquivo (PDF da pasta, foto da câmera
 * ou da galeria), título, categoria e data. Editando: só título, categoria e data mudam (o arquivo
 * não se troca: exclua e envie outro). Mount it only while open so every opening starts clean.
 */
export function DocumentModal({
  document,
  onClose,
  onUpload,
  onUpdate,
  onDelete,
}: {
  document?: DocumentDoc
  onClose: () => void
  onUpload: (input: { fields: DocumentFields; localUri: string; fileName: string; contentType: string; size: number }) => Promise<void>
  onUpdate: (docId: string, fields: DocumentFields) => Promise<void>
  onDelete: (docId: string) => Promise<void>
}) {
  const colors = useColors()
  const editing = document !== undefined
  const [title, setTitle] = useState(document?.title ?? '')
  const [category, setCategory] = useState<DocumentCategory>(document?.category ?? 'exame')
  const [date, setDate] = useState(document?.docDate ? formatBirthDate(document.docDate) : '')
  const [file, setFile] = useState<PickedFile | null>(null)
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [submitError, setSubmitError] = useState<string | undefined>(undefined)

  const parsedDate = parseDocDate(date)
  const errors = validateDocument(
    { title },
    editing ? { size: document.size, contentType: document.contentType } : file ? { size: file.size, contentType: file.contentType } : null
  )
  const dateError = attempted ? parsedDate.error : undefined

  async function pickPdfOrImage() {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: [...DOCUMENT_TYPES], copyToCacheDirectory: true })
      if (result.canceled || !result.assets[0]) return
      const asset = result.assets[0]
      setFile({
        uri: asset.uri,
        fileName: asset.name,
        size: asset.size ?? 0,
        contentType: detectDocumentType(asset.name, asset.mimeType),
      })
    } catch (e) {
      console.warn('document picker failed', e)
      Alert.alert('Não foi possível abrir o arquivo', 'Tente escolher o arquivo de novo.')
    }
  }

  async function pickPhoto(source: PhotoSource) {
    try {
      const { image, denied } = await pickDocumentImage(source)
      if (denied) {
        Alert.alert('Permissão necessária', 'Libere o acesso à câmera nas configurações do aparelho para fotografar o documento.', [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Abrir configurações', onPress: () => void Linking.openSettings() },
        ])
        return
      }
      if (image) setFile({ ...image, contentType: 'image/jpeg' })
    } catch (e) {
      console.warn('document photo failed', e)
      Alert.alert('Não foi possível usar a foto', 'Tente de novo.')
    }
  }

  async function handleSubmit() {
    if (submitting) return
    setAttempted(true)
    if (hasDocumentErrors(errors) || parsedDate.error) return
    const fields: DocumentFields = { title: title.trim(), category, docDate: parsedDate.value ?? null }
    setSubmitting(true)
    setSubmitError(undefined)
    try {
      if (editing) await onUpdate(document.id, fields)
      else if (file?.contentType) {
        await onUpload({ fields, localUri: file.uri, fileName: file.fileName, contentType: file.contentType, size: file.size })
      }
      onClose()
    } catch (e) {
      console.warn('saveDocument failed', e)
      setSubmitError(limitMessageOf(e) ?? 'Não foi possível salvar o documento. Verifique sua conexão e tente novamente.')
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!editing || submitting) return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    setSubmitting(true)
    setSubmitError(undefined)
    try {
      await onDelete(document.id)
      onClose()
    } catch (e) {
      console.warn('deleteDocument failed', e)
      setSubmitError('Não foi possível excluir o documento. Verifique sua conexão e tente novamente.')
      setSubmitting(false)
    }
  }

  const fileLabel = editing ? document.fileName : file ? `${file.fileName} · ${formatSize(file.size)}` : undefined

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: 'rgba(22,40,58,0.45)' }}
      >
        <SheetCard className="w-full rounded-3xl bg-surface p-5" style={{ maxHeight: '90%' }}>
          <Text className="font-hanken-extrabold text-heading text-lg mb-1">
            {editing ? 'Editar documento' : 'Novo documento'}
          </Text>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <FieldLabel>Arquivo</FieldLabel>
            {fileLabel ? (
              <View className="min-h-[52px] rounded-2xl bg-field px-4 flex-row items-center gap-3 mb-1">
                <MaterialIcons
                  name={(editing ? document.contentType : file?.contentType) === 'application/pdf' ? 'picture-as-pdf' : 'image'}
                  size={22}
                  color={colors.heading}
                />
                <Text className="flex-1 font-hanken-medium text-ink text-[15px]" numberOfLines={1}>
                  {fileLabel}
                </Text>
              </View>
            ) : null}
            {!editing ? (
              <View className="flex-row gap-2 mt-1">
                {[
                  { icon: 'upload-file' as const, label: 'PDF ou imagem', onPress: () => void pickPdfOrImage() },
                  { icon: 'photo-camera' as const, label: 'Câmera', onPress: () => void pickPhoto('camera') },
                  { icon: 'photo-library' as const, label: 'Galeria', onPress: () => void pickPhoto('gallery') },
                ].map((b) => (
                  <Pressable
                    key={b.label}
                    accessibilityRole="button"
                    accessibilityLabel={b.label}
                    onPress={b.onPress}
                    className="flex-1 min-h-[64px] rounded-2xl bg-field border-[1.6px] border-hairline items-center justify-center gap-1 active:opacity-80"
                  >
                    <MaterialIcons name={b.icon} size={22} color={colors.heading} />
                    <Text className="font-hanken-medium text-ink text-[12px] text-center">{b.label}</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text className="font-hanken text-muted text-[13px]">
                O arquivo não pode ser trocado. Para enviar outro, exclua este documento e adicione de novo.
              </Text>
            )}
            <FieldError message={attempted ? errors.file : undefined} />

            <FieldLabel>Título</FieldLabel>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Ex: Hemograma completo"
              placeholderTextColor={colors.placeholder}
              maxLength={100}
              accessibilityLabel="Título do documento"
              className={INPUT_CLASS}
            />
            <FieldError message={attempted ? errors.title : undefined} />

            <FieldLabel>Categoria</FieldLabel>
            <View className="flex-row flex-wrap gap-2">
              {DOCUMENT_CATEGORIES.map((c) => (
                <Chip key={c} label={DOCUMENT_CATEGORY_LABELS[c]} active={category === c} onPress={() => setCategory(c)} />
              ))}
            </View>

            <FieldLabel optional>Data do documento</FieldLabel>
            <TextInput
              value={date}
              onChangeText={(next) => setDate((prev) => maskInput(prev, next, maskBirthDate))}
              placeholder="dd/mm/aaaa"
              placeholderTextColor={colors.placeholder}
              keyboardType="number-pad"
              maxLength={10}
              accessibilityLabel="Data do documento (opcional)"
              className={INPUT_CLASS}
            />
            <FieldError message={dateError} />
          </ScrollView>

          {submitError ? (
            <Text className="font-hanken-medium text-terracottaDark text-[13px] text-center mt-4">{submitError}</Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={editing ? 'Salvar alterações' : 'Enviar documento'}
            disabled={submitting}
            onPress={handleSubmit}
            className="min-h-[52px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mt-4 active:opacity-90"
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <MaterialIcons name={editing ? 'check' : 'cloud-upload'} size={19} color={colors.onPrimary} />
            )}
            <Text className="font-hanken-bold text-base text-onPrimary">{editing ? 'Salvar alterações' : 'Enviar documento'}</Text>
          </Pressable>

          {editing ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmDelete ? 'Confirmar exclusão' : 'Excluir documento'}
              disabled={submitting}
              onPress={handleDelete}
              className="min-h-[52px] px-4 items-center justify-center mt-3 rounded-2xl active:opacity-70"
              style={{ backgroundColor: colors.dangerTint(0.08) }}
            >
              <Text className="font-hanken-bold text-base text-center" style={{ color: colors.danger }}>
                {confirmDelete ? 'Toque de novo para confirmar a exclusão' : 'Excluir documento'}
              </Text>
            </Pressable>
          ) : null}

          <CancelButton minHeight={52} onPress={onClose} />
        </SheetCard>
      </KeyboardAvoidingView>
    </Modal>
  )
}
