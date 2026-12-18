// Política de senha do cadastro: ao menos 8 caracteres e fora da lista de senhas comuns (o que mais
// vale contra tentativas em massa, sem exigir símbolos e maiúsculas que complicam a vida de quem
// é idoso). O Firebase também aplica a política configurada no console (mínimo de 8).

export const MIN_PASSWORD_LENGTH = 8

const COMMON = new Set([
  '12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', '12341234', '123123123',
  'password', 'password1', 'senha123', 'senha1234', 'senha@123', 'abc12345', 'abcd1234', 'qwerty123',
  'qwertyuiop', 'brasil123', 'brasil2020', 'brasileiro', 'mudar123', 'admin123', 'iloveyou', 'elder123',
])

/** Mensagem do problema da senha, ou `undefined` quando ela serve. */
export function passwordProblem(password: string): string | undefined {
  if (!password) return 'Crie uma senha.'
  if (password.length < MIN_PASSWORD_LENGTH) return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`
  const normalized = password.toLowerCase()
  if (COMMON.has(normalized) || /^(.)\1+$/.test(normalized)) {
    return 'Essa senha é fácil de adivinhar. Misture letras e números ou use uma frase.'
  }
  return undefined
}
