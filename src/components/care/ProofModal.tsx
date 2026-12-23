import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import * as DocumentPicker from 'expo-document-picker'
import { useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, Text, View } from 'react-native'

import { limitMessageOf } from '@/services/circle-limits'
import {
  DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  detectDocumentType,
  formatSize,
} from '@/services/documents'
import type { ProofFile } from '@/services/firebase/tasks'
import { pickDocumentImage, type PhotoSource } from '@/services/photos'
import { Modal, useColors } from '@/theme/theme-context'

import { CancelButton, ModalSheet } from './TaskPickers'

/**
 * Comprovante de conclusão: o responsável por uma tarefa que exige comprovante escolhe uma foto (câmera
 * ou galeria) ou um PDF e envia junto com o aviso de que fez. Sem arquivo não há como enviar.
 * Mount it only while open so every opening starts clean.
 */
export function ProofModal({
  taskTitle,
  onClose,
  onSend,
}: {
  taskTitle: string
  onClose: () => void
  onSend: (file: ProofFile) => Promise<void>
}) {
  const colors = useColors()
  const [file, setFile] = useState<ProofFile | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)

  function choose(next: ProofFile) {
    setError(undefined)
    setFile(next)
  }

  async function pickFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: [...DOCUMENT_TYPES], copyToCacheDirectory: true })
      if (result.canceled || !result.assets[0]) return
      const asset = result.assets[0]
      const contentType = detectDocumentType(asset.name, asset.mimeType)
      if (!contentType) return setError('Escolha uma foto (JPG ou PNG) ou um PDF.')
      if ((asset.size ?? 0) > MAX_DOCUMENT_BYTES) return setError('O arquivo passa de 10 MB. Escolha um menor.')
      choose({ localUri: asset.uri, fileName: asset.name, size: asset.size ?? 0, contentType })
    } catch (e) {
      console.warn('proof picker failed', e)
      setError('Não foi possível abrir o arquivo. Tente de novo.')
    }
  }

  async function pickPhoto(source: PhotoSource) {
    try {
      const { image, denied } = await pickDocumentImage(source)
      if (denied) {
        Alert.alert('Permissão necessária', 'Libere o acesso à câmera nas configurações do aparelho para fotografar o comprovante.', [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Abrir configurações', onPress: () => void Linking.openSettings() },
        ])
        return
      }
      if (image) choose({ localUri: image.uri, fileName: image.fileName, size: image.size, contentType: 'image/jpeg' })
    } catch (e) {
      console.warn('proof photo failed', e)
      setError('Não foi possível usar a foto. Tente de novo.')
    }
  }

  async function send() {
    if (!file || sending) return
    setSending(true)
    setError(undefined)
    try {
      await onSend(file)
      onClose()
    } catch (e) {
      console.warn('proof send failed', e)
      setError(limitMessageOf(e) ?? 'Não foi possível enviar o comprovante. Verifique sua conexão e tente de novo.')
      setSending(false)
    }
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <ModalSheet onClose={sending ? () => undefined : onClose}>
        <Text className="font-hanken-extrabold text-heading text-lg mb-1">Comprovante</Text>
        <Text className="font-hanken text-muted text-[14px] leading-5 mb-4">
          Quem criou “{taskTitle}” pediu um comprovante. Anexe uma foto ou um PDF e envie para avisar que fez.
        </Text>

        <View className="flex-row gap-2">
          {[
            { icon: 'photo-camera' as const, label: 'Câmera', onPress: () => void pickPhoto('camera') },
            { icon: 'photo-library' as const, label: 'Galeria', onPress: () => void pickPhoto('gallery') },
            { icon: 'upload-file' as const, label: 'PDF', onPress: () => void pickFile() },
          ].map((b) => (
            <Pressable
              key={b.label}
              accessibilityRole="button"
              accessibilityLabel={b.label}
              disabled={sending}
              onPress={b.onPress}
              className="flex-1 min-h-[64px] rounded-2xl bg-field border-[1.6px] border-hairline items-center justify-center gap-1 active:opacity-80"
            >
              <MaterialIcons name={b.icon} size={22} color={colors.heading} />
              <Text className="font-hanken-medium text-ink text-[12px] text-center">{b.label}</Text>
            </Pressable>
          ))}
        </View>

        {file ? (
          <View className="flex-row items-center gap-3 mt-3 rounded-2xl bg-field px-4 py-3">
            <MaterialIcons name={file.contentType === 'application/pdf' ? 'picture-as-pdf' : 'image'} size={22} color={colors.heading} />
            <View className="flex-1">
              <Text numberOfLines={1} className="font-hanken-bold text-ink text-[14px]">{file.fileName}</Text>
              <Text className="font-hanken text-muted text-[12px]">{formatSize(file.size)}</Text>
            </View>
          </View>
        ) : null}

        {error ? <Text accessibilityRole="alert" className="font-hanken-medium text-terracottaDark text-[13px] mt-3">{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar comprovante e avisar que fez"
          accessibilityState={{ disabled: !file || sending }}
          disabled={!file || sending}
          onPress={() => void send()}
          className="min-h-[52px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mt-4 active:opacity-90"
          style={{ opacity: file ? 1 : 0.45 }}
        >
          {sending ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <MaterialIcons name="cloud-upload" size={19} color={colors.onPrimary} />}
          <Text className="font-hanken-bold text-base text-onPrimary">Enviar e avisar que fiz</Text>
        </Pressable>
        <CancelButton large onPress={sending ? () => undefined : onClose} />
      </ModalSheet>
    </Modal>
  )
}
