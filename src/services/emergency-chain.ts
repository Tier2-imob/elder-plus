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

/** Como o botão de emergência é acionado: segurando por um tempo ou com dois toques rápidos. */
export type EmergencyTrigger = 'hold' | 'double'

/** Intervalo máximo entre os dois toques para valer como toque duplo. */
export const DOUBLE_TAP_MS = 500

/** O toque de agora (`now`) completa um toque duplo com o anterior (`last`, ou `null` se não houve)? */
export function isDoubleTap(last: number | null, now: number): boolean {
  return last !== null && now - last >= 0 && now - last <= DOUBLE_TAP_MS
}
