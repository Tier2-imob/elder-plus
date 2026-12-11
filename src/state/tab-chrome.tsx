import { createContext, useContext, useEffect } from 'react'

/**
 * Deixa uma tela esconder a barra de abas flutuante e desligar o arrasto entre abas (por exemplo, o
 * Mural com uma conversa aberta, onde o campo de texto ocupa a parte de baixo).
 */
export const TabChromeContext = createContext<(hidden: boolean) => void>(() => {})

/** Esconde a barra de abas enquanto `hidden` for verdadeiro (e a mostra de novo ao sair). */
export function useHideTabChrome(hidden: boolean) {
  const setHidden = useContext(TabChromeContext)
  useEffect(() => {
    setHidden(hidden)
    return () => setHidden(false)
  }, [hidden, setHidden])
}
