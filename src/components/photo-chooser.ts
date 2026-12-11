import { Alert, Linking } from 'react-native'

import { pickPhoto, type PhotoPreset, type PhotoSource } from '@/services/photos'

/**
 * Pergunta de onde vem a foto (câmera ou galeria; "Remover" quando já há uma), reduz e comprime
 * a imagem e entrega o resultado: um data URI, ou `null` para remover. Cancelar não chama nada.
 */
export function choosePhoto({
  title,
  preset,
  hasPhoto,
  onChange,
}: {
  title: string
  preset: PhotoPreset
  hasPhoto: boolean
  onChange: (photo: string | null) => void | Promise<void>
}) {
  async function run(source: PhotoSource) {
    try {
      const { photo, denied } = await pickPhoto(source, preset)
      if (denied) {
        Alert.alert('Permissão necessária', 'Libere o acesso à câmera nas configurações do aparelho para tirar a foto.', [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Abrir configurações', onPress: () => void Linking.openSettings() },
        ])
        return
      }
      if (photo) await onChange(photo)
    } catch (e) {
      console.warn('photo failed', e)
      Alert.alert('Não foi possível usar a foto', 'Tente outra imagem ou confira sua conexão e tente de novo.')
    }
  }

  Alert.alert(title, undefined, [
    { text: 'Tirar foto', onPress: () => void run('camera') },
    { text: 'Escolher da galeria', onPress: () => void run('gallery') },
    ...(hasPhoto
      ? [
          {
            text: 'Remover foto',
            style: 'destructive' as const,
            onPress: () => {
              void Promise.resolve(onChange(null)).catch((e) => {
                console.warn('remove photo failed', e)
                Alert.alert('Não foi possível remover a foto', 'Confira sua conexão e tente de novo.')
              })
            },
          },
        ]
      : []),
    { text: 'Cancelar', style: 'cancel' as const },
  ])
}
