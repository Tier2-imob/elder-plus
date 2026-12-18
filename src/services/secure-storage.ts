import AsyncStorage from '@react-native-async-storage/async-storage'
import { gcm } from '@noble/ciphers/aes.js'

// Armazenamento local CRIPTOGRAFADO. Os dados de cuidado (perfil, tarefas, fotos) e a sessão do
// Firebase ficavam em texto no AsyncStorage; aqui cada valor é cifrado com AES-256-GCM antes de ir
// para o disco. A chave tem 32 bytes aleatórios, nasce no primeiro uso e fica no Keystore do Android
// (expo-secure-store), nunca junto dos dados: quem copiar os arquivos do app (backup, aparelho
// com root) lê só texto cifrado. Um valor adulterado ou de outra instalação falha na autenticação do
// GCM e é tratado como ausente (o app busca de novo no servidor).

const KEY_NAME = 'elder.storage.key.v1'
const PREFIX = 'enc1:'

let keyPromise: Promise<Uint8Array> | null = null

const toBase64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

const fromBase64 = (text: string): Uint8Array => {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** A chave do aparelho: lida do Keystore ou criada agora (uma só vez, mesmo com chamadas simultâneas). */
function deviceKey(): Promise<Uint8Array> {
  if (!keyPromise) {
    keyPromise = (async () => {
      // Carregados aqui, não no topo: numa build antiga sem o módulo nativo a falha fica restrita ao uso.
      const SecureStore = await import('expo-secure-store')
      const Crypto = await import('expo-crypto')
      const saved = await SecureStore.getItemAsync(KEY_NAME)
      if (saved) return fromBase64(saved)
      const created = Crypto.getRandomBytes(32)
      await SecureStore.setItemAsync(KEY_NAME, toBase64(created), {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      })
      return created
    })().catch((e) => {
      keyPromise = null
      throw e
    })
  }
  return keyPromise
}

/** Cifra um texto: "enc1:" + base64(nonce de 12 bytes + texto cifrado com etiqueta de autenticação). */
export async function encryptText(plain: string): Promise<string> {
  const Crypto = await import('expo-crypto')
  const nonce = Crypto.getRandomBytes(12)
  const sealed = gcm(await deviceKey(), nonce).encrypt(new TextEncoder().encode(plain))
  const out = new Uint8Array(nonce.length + sealed.length)
  out.set(nonce)
  out.set(sealed, nonce.length)
  return PREFIX + toBase64(out)
}

/** Decifra; `null` se o valor não for deste formato, foi adulterado ou veio de outra chave. */
export async function decryptText(stored: string): Promise<string | null> {
  if (!stored.startsWith(PREFIX)) return null
  try {
    const data = fromBase64(stored.slice(PREFIX.length))
    const plain = gcm(await deviceKey(), data.subarray(0, 12)).decrypt(data.subarray(12))
    return new TextDecoder().decode(plain)
  } catch {
    return null
  }
}

/**
 * Mesma interface do AsyncStorage (getItem/setItem/removeItem), com os valores cifrados. É o que a
 * sessão do Firebase Auth e o cache local usam. Valor antigo em texto puro ou ilegível lê como `null`.
 */
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const stored = await AsyncStorage.getItem(key)
    if (stored === null) return null
    const plain = await decryptText(stored)
    // Só em desenvolvimento: valor em texto puro gravado enquanto o módulo nativo faltava na build.
    return plain ?? (__DEV__ && !stored.startsWith(PREFIX) ? stored : null)
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(key, await encryptText(value))
    } catch (e) {
      // Build de desenvolvimento antiga, sem o módulo nativo da chave: grava em texto puro (só em dev).
      // Em produção a falha sobe: nunca se grava dado sem cifrar.
      if (!__DEV__) throw e
      console.warn('secure storage unavailable; saving without encryption (dev only)')
      await AsyncStorage.setItem(key, value)
    }
  },
  async removeItem(key: string): Promise<void> {
    await AsyncStorage.removeItem(key)
  },
}
