// Busca da tela Explorar: acha telas e ações do app (não procura nos dados). Cada atalho some quando a
// pessoa não pode usá-lo (sem círculo, sem a permissão), para a busca nunca levar a uma porta fechada.

/** A aba de Cuidados e, opcionalmente, o formulário que abre sozinho. */
export type CareTarget = {
  kind: 'care'
  tab: 'rotina' | 'saude' | 'familia'
  action?: 'nova-tarefa' | 'novo-medicamento' | 'novo-cartao' | 'convidar'
}

export type SearchTarget =
  | CareTarget
  | { kind: 'route'; path: '/account' | '/account-profiles' | '/account-emergency' | '/account-categories' }
  | { kind: 'tab'; key: 'mural' }

/** O que a pessoa pode usar agora (vem do círculo ativo e das permissões). */
export type SearchCapabilities = {
  hasCircle: boolean
  seeRoutine: boolean
  editRoutine: boolean
  seeHealth: boolean
  editHealth: boolean
  seeDocuments: boolean
  manageMembers: boolean
}

export type SearchEntry = {
  id: string
  title: string
  /** Frase curta que explica para onde o atalho leva. */
  hint: string
  icon: string
  /** Outras palavras que a pessoa pode digitar para chegar aqui. */
  keywords: string[]
  target: SearchTarget
  /** Quando existe, o atalho só aparece se a função devolver verdadeiro. */
  available?: (can: SearchCapabilities) => boolean
}

export const SEARCH_ENTRIES: SearchEntry[] = [
  {
    id: 'rotina',
    title: 'Rotina',
    hint: 'Tarefas de hoje e dos próximos dias',
    icon: 'event-note',
    keywords: ['tarefas', 'agenda', 'dia', 'semana', 'cuidados', 'afazeres'],
    target: { kind: 'care', tab: 'rotina' },
    available: (c) => c.hasCircle && c.seeRoutine,
  },
  {
    id: 'nova-tarefa',
    title: 'Nova tarefa',
    hint: 'Criar uma tarefa na rotina',
    icon: 'add-task',
    keywords: ['adicionar tarefa', 'criar tarefa', 'agendar', 'lembrete', 'compromisso'],
    target: { kind: 'care', tab: 'rotina', action: 'nova-tarefa' },
    available: (c) => c.hasCircle && c.seeRoutine && c.editRoutine,
  },
  {
    id: 'saude',
    title: 'Saúde',
    hint: 'Medicamentos, doses e cartões do plano',
    icon: 'favorite',
    keywords: ['medicamentos', 'remedios', 'doses', 'resumo da semana', 'cuidados'],
    target: { kind: 'care', tab: 'saude' },
    available: (c) => c.hasCircle && (c.seeHealth || c.seeDocuments),
  },
  {
    id: 'novo-medicamento',
    title: 'Novo medicamento',
    hint: 'Cadastrar um medicamento e seus horários',
    icon: 'medication',
    keywords: ['adicionar medicamento', 'remedio', 'comprimido', 'dose', 'receita', 'posologia'],
    target: { kind: 'care', tab: 'saude', action: 'novo-medicamento' },
    available: (c) => c.hasCircle && c.seeHealth && c.editHealth,
  },
  {
    id: 'novo-cartao',
    title: 'Cartão do plano de saúde',
    hint: 'Adicionar a carteirinha do plano',
    icon: 'credit-card',
    keywords: ['carteirinha', 'convenio', 'plano', 'operadora', 'unimed', 'cartao', 'adicionar cartao'],
    target: { kind: 'care', tab: 'saude', action: 'novo-cartao' },
    available: (c) => c.hasCircle && c.seeHealth && c.editHealth,
  },
  {
    id: 'prontuario',
    title: 'Prontuário',
    hint: 'Exames, receitas, laudos e vacinas',
    icon: 'folder-shared',
    keywords: ['documentos', 'exames', 'receitas', 'laudos', 'vacinas', 'arquivos', 'pdf'],
    target: { kind: 'care', tab: 'saude' },
    available: (c) => c.hasCircle && c.seeDocuments,
  },
  {
    id: 'familia',
    title: 'Família',
    hint: 'Membros do círculo e dados da pessoa assistida',
    icon: 'groups',
    keywords: ['membros', 'circulo', 'circulos', 'pessoa assistida', 'idoso', 'permissoes', 'trocar de circulo'],
    target: { kind: 'care', tab: 'familia' },
    available: (c) => c.hasCircle,
  },
  {
    id: 'convidar',
    title: 'Convidar para o círculo',
    hint: 'Gerar um convite para um familiar ou profissional',
    icon: 'person-add',
    keywords: ['convite', 'adicionar pessoa', 'novo membro', 'codigo', 'familiar', 'profissional'],
    target: { kind: 'care', tab: 'familia', action: 'convidar' },
    available: (c) => c.hasCircle && c.manageMembers,
  },
  {
    id: 'mural',
    title: 'Mural de recados',
    hint: 'Conversas e recados dos seus círculos',
    icon: 'forum',
    keywords: ['recados', 'conversa', 'mensagens', 'chat', 'bilhete', 'avisos'],
    target: { kind: 'tab', key: 'mural' },
  },
  {
    id: 'conta',
    title: 'Minha conta',
    hint: 'Foto de perfil e configurações',
    icon: 'account-circle',
    keywords: ['perfil', 'foto', 'configuracoes', 'ajustes', 'sair', 'conta'],
    target: { kind: 'route', path: '/account' },
  },
  {
    id: 'perfis',
    title: 'Meus perfis',
    hint: 'Idoso e família: ligar, desligar e escolher o perfil em uso',
    icon: 'badge',
    keywords: ['perfil', 'idoso', 'familia', 'trocar perfil', 'papel'],
    target: { kind: 'route', path: '/account-profiles' },
  },
  {
    id: 'emergencia',
    title: 'Contato de emergência',
    hint: 'Quem o botão de emergência chama',
    icon: 'emergency',
    keywords: ['socorro', 'ligar', 'telefone', 'urgencia', 'sos', 'contatos'],
    target: { kind: 'route', path: '/account-emergency' },
  },
  {
    id: 'toque-duplo',
    title: 'Emergência com dois toques',
    hint: 'Ligar com dois toques rápidos em vez de segurar (em Minha conta)',
    icon: 'touch-app',
    keywords: ['botao de emergencia', 'segurar', 'toque duplo', 'dois toques', 'acionar', 'ligar'],
    target: { kind: 'route', path: '/account' },
  },
  {
    id: 'categorias',
    title: 'Minhas categorias',
    hint: 'Categorias das tarefas',
    icon: 'label',
    keywords: ['categoria', 'tarefas', 'cores', 'etiquetas'],
    target: { kind: 'route', path: '/account-categories' },
  },
  {
    id: 'contraste',
    title: 'Alto contraste',
    hint: 'Trocar o tema do app (em Minha conta)',
    icon: 'contrast',
    keywords: ['tema', 'escuro', 'acessibilidade', 'cores', 'visual', 'modo escuro', 'fonte'],
    target: { kind: 'route', path: '/account' },
  },
]

/** Minúsculas, sem acentos e sem pontuação: "Saúde" e "saude" são a mesma palavra. */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Pontua uma palavra digitada contra o atalho: título pesa mais que dica e palavras-chave. */
function scoreWord(word: string, entry: SearchEntry): number {
  const title = normalizeSearch(entry.title)
  const titleWords = title.split(' ')
  if (titleWords.some((w) => w === word)) return 10
  if (titleWords.some((w) => w.startsWith(word))) return 8
  if (title.includes(word)) return 5
  const keywords = entry.keywords.map(normalizeSearch)
  if (keywords.some((k) => k.split(' ').some((w) => w === word) )) return 6
  if (keywords.some((k) => k.split(' ').some((w) => w.startsWith(word)))) return 4
  if (normalizeSearch(entry.hint).split(' ').some((w) => w.startsWith(word))) return 2
  return 0
}

/**
 * Os atalhos que combinam com o que foi digitado, do mais para o menos relevante. Todas as palavras
 * digitadas precisam combinar com algo do atalho. Vazio: nenhum resultado.
 */
export function searchEntries(
  text: string,
  can: SearchCapabilities,
  entries: SearchEntry[] = SEARCH_ENTRIES,
  limit = 6
): SearchEntry[] {
  const words = normalizeSearch(text).split(' ').filter(Boolean)
  if (words.length === 0) return []
  return entries
    .filter((entry) => !entry.available || entry.available(can))
    .map((entry, index) => {
      const scores = words.map((w) => scoreWord(w, entry))
      return { entry, index, score: scores.every((s) => s > 0) ? scores.reduce((a, b) => a + b, 0) : 0 }
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((r) => r.entry)
}
