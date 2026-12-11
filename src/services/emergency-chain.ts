/**
 * Regras da sequência de ligações do botão de emergência (puras, testadas).
 *
 * O Android não diz se uma ligação foi atendida, só quanto tempo ela durou. Por isso:
 * - ligação CURTA (ocupado, recusada, caiu): liga para o próximo contato sozinho;
 * - ligação LONGA (alguém atendeu, ou a caixa postal): pergunta "Conseguiu falar com alguém?".
 */

/** Até quantos segundos uma ligação conta como "curta" (não foi atendida de verdade). */
export const SHORT_CALL_SECONDS = 20

/** O que fazer depois de uma ligação que acabou de terminar. */
export type AfterCall = 'finish' | 'next' | 'ask'

/**
 * @param seconds duração da ligação que terminou
 * @param hasNext existe outro contato depois deste?
 */
export function afterCall(seconds: number, hasNext: boolean): AfterCall {
  if (!hasNext) return 'finish'
  return seconds < SHORT_CALL_SECONDS ? 'next' : 'ask'
}
