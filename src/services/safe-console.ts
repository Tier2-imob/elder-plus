// Console seguro para produção. Os `console.warn(..., erro)` do app registram objetos de erro do
// Firebase e do React Native, que podem trazer dados pessoais (caminhos com ids, trechos de documentos,
// e-mails). Em release isso é filtrado: `log`, `info` e `debug` calam e `warn`/`error` mostram só a
// mensagem de texto do app e o código do erro, nunca o objeto inteiro nem a pilha. Em desenvolvimento
// nada muda. Importado antes de qualquer outro código do app, em src/app/_layout.tsx.

/** O que se pode mostrar de um argumento: textos curtos do app e o código de um erro. */
export function sanitizeLogArgs(args: unknown[]): unknown[] {
  return args.map((arg) => {
    if (typeof arg === 'string') return arg.length > 120 ? `${arg.slice(0, 120)}…` : arg
    if (arg && typeof arg === 'object' && 'code' in arg && typeof (arg as { code: unknown }).code === 'string') {
      return `[erro ${(arg as { code: string }).code}]`
    }
    return arg instanceof Error ? '[erro]' : '[dado omitido]'
  })
}

export function installSafeConsole(target: Pick<Console, 'log' | 'info' | 'debug' | 'warn' | 'error'> = console): void {
  const quiet = () => undefined
  target.log = quiet
  target.info = quiet
  target.debug = quiet
  const warn = target.warn.bind(target)
  const error = target.error.bind(target)
  target.warn = (...args: unknown[]) => warn(...sanitizeLogArgs(args))
  target.error = (...args: unknown[]) => error(...sanitizeLogArgs(args))
}

if (!__DEV__) installSafeConsole()
