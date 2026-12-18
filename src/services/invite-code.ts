// Código de convite do círculo (sem dependências do app, para poder ser testado).

// Sem 0/O e 1/I/L, que se confundem ao ditar ou digitar.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
/** Convites novos têm 10 caracteres; os de 8 (de versões anteriores) continuam valendo até expirar. */
const CODE_LENGTH = 10
const LEGACY_CODE_LENGTH = 8

/**
 * Código de convite como "ELDER-K7QM3-WZP9X" (31^10 ≈ 8,2e14 combinações). Os caracteres vêm de um
 * gerador criptográfico (`randomBytes`, de expo-crypto no app), sorteados sem viés: bytes a partir de
 * 248 (múltiplo de 31) são descartados. O código é o que impede alguém de adivinhar convites: o
 * espaço grande, o bloqueio no cliente e a aprovação de todo novo membro por quem gerencia se somam.
 */
export function makeInviteCode(randomBytes: (count: number) => Uint8Array): string {
  const limit = 256 - (256 % CODE_ALPHABET.length)
  let raw = ''
  while (raw.length < CODE_LENGTH) {
    for (const byte of randomBytes(CODE_LENGTH * 2)) {
      if (byte < limit && raw.length < CODE_LENGTH) raw += CODE_ALPHABET[byte % CODE_ALPHABET.length]
    }
  }
  return `ELDER-${raw.slice(0, 5)}-${raw.slice(5)}`
}

/** Normalize what the user typed ("elder k7qm3wzp", "K7QM-3WZP") to the stored code format. */
export function normalizeInviteCode(input: string): string | null {
  const raw = input.trim().toUpperCase().replace(/^ELDER/, '').replace(/[^A-Z0-9]/g, '')
  if ([...raw].some((c) => !CODE_ALPHABET.includes(c))) return null
  if (raw.length === CODE_LENGTH) return `ELDER-${raw.slice(0, 5)}-${raw.slice(5)}`
  if (raw.length === LEGACY_CODE_LENGTH) return `ELDER-${raw.slice(0, 4)}-${raw.slice(4)}`
  return null
}
