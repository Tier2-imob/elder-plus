import { Image } from 'expo-image'
import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'

import { clearDocumentCache, saveToCache } from '@/services/document-files'
import { downloadTaskProof } from '@/services/firebase/tasks'
import { Modal } from '@/theme/theme-context'

import { GhostButton } from './TaskPickers'
import type { Task } from './types'

/**
 * "Ver comprovante": baixa o arquivo (só quem criou a tarefa e quem conclui tarefas consegue: é a regra do
 * Storage) e o mostra. Foto abre aqui mesmo; PDF abre no leitor do aparelho. A cópia é temporária.
 */
export function ProofButton({ task }: { task: Task }) {
  const [opening, setOpening] = useState(false)
  const [image, setImage] = useState<string | null>(null)
  const proof = task.proof
  if (!proof) return null

  async function open() {
    if (!proof || opening) return
    setOpening(true)
    try {
      const uri = saveToCache(await downloadTaskProof(proof), proof.fileName)
      if (proof.contentType === 'application/pdf') {
        // Carregado só aqui: o módulo nativo só existe em builds feitas depois do prontuário.
        const Sharing = await import('expo-sharing')
        if (!(await Sharing.isAvailableAsync())) throw new Error('sharing-unavailable')
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Comprovante: ${task.title}` })
      } else {
        setImage(uri)
      }
    } catch (e) {
      console.warn('open proof failed', e)
      Alert.alert('Não foi possível abrir o comprovante', 'Verifique sua conexão e tente de novo.')
    } finally {
      setOpening(false)
    }
  }

  function close() {
    setImage(null)
    clearDocumentCache()
  }

  return (
    <>
      <GhostButton label={opening ? 'Abrindo…' : 'Ver comprovante'} icon="attach-file" onPress={() => void open()} />
      {image ? (
        <Modal transparent visible animationType="fade" onRequestClose={close}>
          <View className="flex-1 justify-center px-4" style={{ backgroundColor: 'rgba(0,0,0,0.92)' }}>
            <Text numberOfLines={2} className="font-hanken-bold text-base mb-3" style={{ color: '#FFFFFF' }}>{`Comprovante: ${task.title}`}</Text>
            <Image source={{ uri: image }} style={{ width: '100%', height: '70%' }} contentFit="contain" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar comprovante"
              onPress={close}
              className="min-h-[52px] rounded-2xl items-center justify-center bg-primary mt-6 active:opacity-90"
            >
              <Text className="font-hanken-bold text-base text-onPrimary">Fechar</Text>
            </Pressable>
          </View>
        </Modal>
      ) : null}
    </>
  )
}
