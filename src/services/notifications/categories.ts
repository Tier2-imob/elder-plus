/**
 * Categorias de notificação do Elder+ e as preferências de cada pessoa. Sem imports: o app e as
 * Cloud Functions (functions/) usam este mesmo arquivo, então o que a pessoa liga ou desliga na tela
 * "Notificações" é exatamente o que o servidor confere antes de enviar.
 *
 * As preferências ficam em users/{uid}/settings/notifications (só a própria pessoa lê e escreve).
 */

export const NOTIFICATION_CATEGORIES = ['mural', 'tarefas', 'medicamentos', 'familia', 'emergencia', 'conta'] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]

export type CategoryInfo = {
  label: string
  description: string
  /** Canal do Android: o som e a vibração de cada categoria se ajustam pelas configurações do sistema. */
  channelId: string
  /** 'high' toca e aparece sobre a tela (emergência e medicamentos); 'default' só avisa. */
  importance: 'default' | 'high'
}

export const CATEGORY_INFO: Record<NotificationCategory, CategoryInfo> = {
  mural: {
    label: 'Mural',
    description: 'Recados novos para o círculo e recados direto para você.',
    channelId: 'mural',
    importance: 'default',
  },
  tarefas: {
    label: 'Tarefas',
    description: 'Tarefas atribuídas a você, lembretes de horário, atrasos e conclusões.',
    channelId: 'tarefas',
    importance: 'default',
  },
  medicamentos: {
    label: 'Medicamentos',
    description: 'Hora de tomar, dose sem registro, estoque acabando e mudanças nos medicamentos.',
    channelId: 'medicamentos',
    importance: 'high',
  },
  familia: {
    label: 'Família e círculo',
    description: 'Pedidos de entrada, aprovações, mudanças de permissão e encerramento do círculo.',
    channelId: 'familia',
    importance: 'default',
  },
  emergencia: {
    label: 'Emergência',
    description: 'Quando alguém do círculo aciona o botão de emergência.',
    channelId: 'emergencia',
    importance: 'high',
  },
  conta: {
    label: 'Conta',
    description: 'Lembretes sobre a sua conta, como cadastrar um contato de emergência.',
    channelId: 'conta',
    importance: 'default',
  },
}

export type NotificationPrefs = {
  categories: Record<NotificationCategory, boolean>
  /** Silêncio à noite: das 22h às 7h só passam os avisos urgentes (emergência e medicamentos). */
  quietHours: boolean
  /** Mostra nomes e detalhes no texto (aparece na tela bloqueada). Desligado = texto neutro, por privacidade. */
  showDetails: boolean
}

export const QUIET_START_HOUR = 22
export const QUIET_END_HOUR = 7

export const DEFAULT_PREFS: NotificationPrefs = {
  categories: { mural: true, tarefas: true, medicamentos: true, familia: true, emergencia: true, conta: true },
  quietHours: true,
  showDetails: false,
}

/** Lê o documento de preferências com segurança: o que faltar ou vier errado cai no padrão. */
export function normalizePrefs(raw: unknown): NotificationPrefs {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const saved = (data.categories && typeof data.categories === 'object' ? data.categories : {}) as Record<string, unknown>
  const categories = { ...DEFAULT_PREFS.categories }
  for (const key of NOTIFICATION_CATEGORIES) {
    if (typeof saved[key] === 'boolean') categories[key] = saved[key]
  }
  return {
    categories,
    quietHours: typeof data.quietHours === 'boolean' ? data.quietHours : DEFAULT_PREFS.quietHours,
    showDetails: typeof data.showDetails === 'boolean' ? data.showDetails : DEFAULT_PREFS.showDetails,
  }
}

/** A hora (0-23) cai no silêncio da noite? */
export function isQuietHour(hour: number): boolean {
  return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR
}

/**
 * O aviso deve chegar? A categoria precisa estar ligada; no silêncio da noite só passa o urgente.
 * (Quem desligou a categoria não recebe nem o urgente dela: a escolha da pessoa vale.)
 */
export function shouldDeliver(prefs: NotificationPrefs, category: NotificationCategory, urgent: boolean, hour: number): boolean {
  if (!prefs.categories[category]) return false
  if (prefs.quietHours && !urgent && isQuietHour(hour)) return false
  return true
}
