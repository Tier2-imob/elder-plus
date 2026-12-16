import { File } from 'expo-file-system'
import * as ImageManipulator from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

/** De onde a foto vem. */
export type PhotoSource = 'camera' | 'gallery'

/** Tamanhos e qualidade: as fotos ficam dentro do documento do Firestore (limite de ~1 MiB). */
export type PhotoPreset = { width: number; quality: number; square: boolean }

/** Foto de perfil: quadrada e pequena (~15 KB). */
export const AVATAR_PRESET: PhotoPreset = { width: 256, quality: 0.6, square: true }
/** Foto de carteirinha: legível, mas leve (~100-200 KB por lado). */
export const CARD_PRESET: PhotoPreset = { width: 1000, quality: 0.55, square: false }

/** Limite de segurança de uma foto já em texto (data URI), para frente + verso caberem no documento. */
export const MAX_PHOTO_CHARS = 380_000

/**
 * Abre a câmera ou a galeria, reduz e comprime a foto e devolve um data URI JPEG (base64).
 * Devolve `null` se a pessoa cancelar ou negar a permissão (`denied` informa o segundo caso).
 */
export async function pickPhoto(
  source: PhotoSource,
  preset: PhotoPreset
): Promise<{ photo: string | null; denied: boolean }> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) return { photo: null, denied: true }
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 1,
    allowsEditing: preset.square,
    aspect: preset.square ? [1, 1] : undefined,
  }
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
  if (result.canceled || !result.assets[0]) return { photo: null, denied: false }

  const rendered = await ImageManipulator.ImageManipulator.manipulate(result.assets[0].uri)
    .resize({ width: preset.width })
    .renderAsync()
  const saved = await rendered.saveAsync({
    format: ImageManipulator.SaveFormat.JPEG,
    compress: preset.quality,
    base64: true,
  })
  if (!saved.base64) return { photo: null, denied: false }
  const photo = `data:image/jpeg;base64,${saved.base64}`
  if (photo.length > MAX_PHOTO_CHARS) throw new Error('photo-too-large')
  return { photo, denied: false }
}

/** Foto de documento (exame, receita): maior que a de perfil para continuar legível. */
export const DOCUMENT_PHOTO_PRESET = { width: 1600, quality: 0.8 }

export type PickedDocumentImage = { uri: string; fileName: string; size: number }

/**
 * Câmera ou galeria para o prontuário: reduz a foto (1600 px) e comprime em JPEG, devolvendo o
 * arquivo local. `null` se a pessoa cancelar; `denied` quando a câmera foi negada.
 */
export async function pickDocumentImage(
  source: PhotoSource
): Promise<{ image: PickedDocumentImage | null; denied: boolean }> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) return { image: null, denied: true }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 }
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
  if (result.canceled || !result.assets[0]) return { image: null, denied: false }

  const rendered = await ImageManipulator.ImageManipulator.manipulate(result.assets[0].uri)
    .resize({ width: DOCUMENT_PHOTO_PRESET.width })
    .renderAsync()
  const saved = await rendered.saveAsync({
    format: ImageManipulator.SaveFormat.JPEG,
    compress: DOCUMENT_PHOTO_PRESET.quality,
  })
  const size = new File(saved.uri).size
  return { image: { uri: saved.uri, fileName: `foto-${Date.now()}.jpg`, size }, denied: false }
}
