import type { NotificationCategory } from '../../../src/services/notifications/categories.ts'

/** Membro de um círculo, como as Cloud Functions precisam dele. */
export type Member = {
  uid: string
  name?: string
  role?: string
  permissions: string[]
  status: string
}

export type NoteText = { title: string; body: string }

/** Uma notificação pronta: o texto neutro (padrão) e o detalhado (se a pessoa ligar "mostrar detalhes"). */
export type Note = {
  category: NotificationCategory
  /** Urgente passa pelo silêncio da noite (emergência e medicamentos). */
  urgent: boolean
  /** Tela que abre ao tocar: uma das rotas permitidas (ver ALLOWED_ROUTES no app). */
  route: string
  neutral: NoteText
  detailed: NoteText
  /** Avisos com a mesma tag se substituem na bandeja (recados em sequência não empilham). */
  tag?: string
}

export type Outgoing = { uid: string; note: Note }
