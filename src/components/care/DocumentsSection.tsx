import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Image } from 'expo-image'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native'

import { useCardStyle } from '@/components/Card'
import { clearDocumentCache, saveToCache } from '@/services/document-files'
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  formatSize,
  type DocumentCategory,
  type DocumentFields,
} from '@/services/documents'
import { downloadDocument, type DocumentDoc } from '@/services/firebase/documents'
import { formatBirthDate } from '@/services/person-data'
import { Modal, useColors } from '@/theme/theme-context'

import { DocumentModal } from './DocumentModal'
import { Chip } from './TaskPickers'

type Upload = (input: {
  fields: DocumentFields
  localUri: string
  fileName: string
  contentType: string
  size: number
}) => Promise<void>

/**
 * "Prontuário": os documentos do círculo (exames, receitas, laudos, vacinas). Quem tem
 * `editar-documentos` adiciona, corrige e exclui; quem só tem `ver-documentos` abre. Imagens abrem
 * aqui mesmo; PDFs abrem no leitor do aparelho. As cópias baixadas são temporárias.
 */
export function DocumentsSection({
  documents,
  loading = false,
  error,
  canEdit,
  onUpload,
  onUpdate,
  onRemove,
}: {
  documents: DocumentDoc[]
  loading?: boolean
  error?: string
  canEdit: boolean
  onUpload: Upload
  onUpdate: (docId: string, fields: DocumentFields) => Promise<void>
  onRemove: (docId: string) => Promise<void>
}) {
  const colors = useColors()
  const cardStyle = useCardStyle()
  const [filter, setFilter] = useState<DocumentCategory | 'todos'>('todos')
  const [form, setForm] = useState<'new' | DocumentDoc | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [image, setImage] = useState<{ uri: string; title: string } | null>(null)

  // Nenhuma cópia temporária fica para trás: limpa ao entrar e ao sair da tela.
  useEffect(() => {
    clearDocumentCache()
    return clearDocumentCache
  }, [])

  const shown = filter === 'todos' ? documents : documents.filter((d) => d.category === filter)

  async function open(document: DocumentDoc) {
    if (opening) return
    setOpening(document.id)
    try {
      const bytes = await downloadDocument(document)
      const uri = saveToCache(bytes, document.fileName)
      if (document.contentType === 'application/pdf') {
        // Carregado só aqui: o módulo nativo existe apenas em builds feitas depois do prontuário, e um
        // import no topo derrubaria a tela inteira numa build antiga.
        const Sharing = await import('expo-sharing')
        if (!(await Sharing.isAvailableAsync())) throw new Error('sharing-unavailable')
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: document.title })
      } else {
        setImage({ uri, title: document.title })
      }
    } catch (e) {
      console.warn('open document failed', e)
      Alert.alert('Não foi possível abrir o documento', 'Verifique sua conexão e tente de novo.')
    } finally {
      setOpening(null)
    }
  }

  function closeImage() {
    setImage(null)
    clearDocumentCache()
  }

  return (
    <View>
      {error ? <Text className="font-hanken-medium text-terracottaDark text-[13px] mb-3">{error}</Text> : null}

      {canEdit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Adicionar documento"
          onPress={() => setForm('new')}
          className="min-h-[56px] rounded-2xl flex-row items-center justify-center gap-2 bg-primary mb-4 active:opacity-90"
        >
          <MaterialIcons name="add" size={20} color={colors.onPrimary} />
          <Text className="font-hanken-bold text-base text-onPrimary">Adicionar documento</Text>
        </Pressable>
      ) : null}

      {documents.length > 0 ? (
        <View className="flex-row flex-wrap gap-2 mb-4">
          <Chip label="Todos" active={filter === 'todos'} onPress={() => setFilter('todos')} />
          {DOCUMENT_CATEGORIES.map((c) => (
            <Chip key={c} label={DOCUMENT_CATEGORY_LABELS[c]} active={filter === c} onPress={() => setFilter(c)} />
          ))}
        </View>
      ) : null}

      {loading && documents.length === 0 ? (
        <Text className="font-hanken text-muted text-sm px-1 py-4">Carregando documentos…</Text>
      ) : shown.length === 0 ? (
        <Text className="font-hanken text-muted text-sm px-1 py-2">
          {documents.length === 0
            ? canEdit
              ? 'Nenhum documento ainda. Adicione exames, receitas e laudos para ter tudo num só lugar.'
              : 'Nenhum documento no prontuário ainda.'
            : 'Nenhum documento nesta categoria.'}
        </Text>
      ) : (
        <View className="gap-3">
          {shown.map((d) => (
            <View key={d.id} className="flex-row items-stretch rounded-3xl overflow-hidden" style={cardStyle}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Abrir ${d.title}. ${DOCUMENT_CATEGORY_LABELS[d.category]}`}
                onPress={() => void open(d)}
                className="flex-1 flex-row items-center gap-4 p-5 active:opacity-70"
              >
                <View className="w-12 h-12 rounded-2xl items-center justify-center bg-primary/10">
                  {opening === d.id ? (
                    <ActivityIndicator size="small" color={colors.heading} />
                  ) : (
                    <MaterialIcons name={d.contentType === 'application/pdf' ? 'picture-as-pdf' : 'image'} size={24} color={colors.heading} />
                  )}
                </View>
                <View className="flex-1">
                  <Text className="font-hanken-extrabold text-heading text-[16px]" numberOfLines={2}>
                    {d.title}
                  </Text>
                  <Text className="font-hanken text-muted text-[13px]" numberOfLines={1}>
                    {DOCUMENT_CATEGORY_LABELS[d.category]}
                    {d.docDate ? ` · ${formatBirthDate(d.docDate)}` : ''} · {formatSize(d.size)}
                  </Text>
                </View>
              </Pressable>
              {canEdit ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${d.title}`}
                  onPress={() => setForm(d)}
                  className="w-14 items-center justify-center active:opacity-70"
                >
                  <MaterialIcons name="edit" size={20} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      )}

      {form ? (
        <DocumentModal
          document={form === 'new' ? undefined : form}
          onClose={() => setForm(null)}
          onUpload={onUpload}
          onUpdate={onUpdate}
          onDelete={onRemove}
        />
      ) : null}

      {image ? (
        <Modal transparent visible animationType="fade" onRequestClose={closeImage}>
          <View className="flex-1 justify-center px-4" style={{ backgroundColor: 'rgba(0,0,0,0.92)' }}>
            <Text className="font-hanken-bold text-base mb-3" style={{ color: '#FFFFFF' }} numberOfLines={2}>
              {image.title}
            </Text>
            <Image source={{ uri: image.uri }} style={{ width: '100%', height: '70%' }} contentFit="contain" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar documento"
              onPress={closeImage}
              className="min-h-[52px] rounded-2xl items-center justify-center bg-primary mt-6 active:opacity-90"
            >
              <Text className="font-hanken-bold text-base text-onPrimary">Fechar</Text>
            </Pressable>
          </View>
        </Modal>
      ) : null}
    </View>
  )
}
