import type MaterialIcons from '@expo/vector-icons/MaterialIcons'

import type { Schedule } from '@/services/posology'
import type { Recurrence } from '@/services/recurrence'
import { toneStyle, type Colors } from '@/theme/theme-context'

// ─── Tipos compartilhados da área Cuidados (privada da família) ───────────────

export type TaskCategory =
  | 'consulta'
  | 'medicacao'
  | 'transporte'
  | 'exame'
  | 'domestica'
  | 'outro'

/** A category the user made up (the name and a color); its icon is always the generic label. */
export type CustomCategory = { label: string; color: string }

/** Colors offered for a custom category. */
export const CUSTOM_CATEGORY_COLORS = ['#1B61E9', '#237952', '#B14D23', '#906222', '#844CD2', '#C0392B']

export type TaskStatus = 'pendente' | 'em_andamento' | 'aguardando' | 'concluida'

export type CategoryMeta = {
  label: string
  icon: keyof typeof MaterialIcons.glyphMap
  color: string
}

export const TASK_CATEGORIES: Record<TaskCategory, CategoryMeta> = {
  consulta:   { label: 'Consulta',         icon: 'local-hospital', color: '#1B61E9' },
  medicacao:  { label: 'Medicação',        icon: 'medication',     color: '#B14D23' },
  transporte: { label: 'Transporte',       icon: 'directions-car', color: '#237952' },
  exame:      { label: 'Exame',            icon: 'assignment',     color: '#906222' },
  domestica:  { label: 'Tarefa doméstica', icon: 'home',           color: '#606E78' },
  outro:      { label: 'Rotina',           icon: 'event-note',     color: '#11375C' },
}

/** Name, icon and color to show for a task's category, built-in or custom. */
export function categoryMetaOf(task: { category?: TaskCategory; customCategory?: CustomCategory }): CategoryMeta {
  if (task.customCategory) {
    return { label: task.customCategory.label, icon: 'label', color: task.customCategory.color }
  }
  return TASK_CATEGORIES[task.category ?? 'outro']
}

export const STATUS_META: Record<TaskStatus, { label: string; color: string; bg: string }> = {
  pendente:     { label: 'Pendente',     color: '#906222', bg: 'rgba(176,120,42,0.12)' },
  em_andamento: { label: 'Em andamento', color: '#1B61E9', bg: 'rgba(91,141,239,0.14)' },
  aguardando:   { label: 'Aguardando confirmação', color: '#906222', bg: 'rgba(176,120,42,0.12)' },
  concluida:    { label: 'Concluída',    color: '#1F6B2A', bg: '#C8E6C9' },
}

/**
 * Cores da pílula de status. No tema claro valem as de STATUS_META; no alto contraste os fundos pastel
 * viram tons translúcidos e o texto é clareado, para ler sobre o fundo escuro.
 */
export function statusChip(
  status: TaskStatus,
  colors: Colors,
  contrast: boolean,
): { label: string; color: string; bg: string } {
  const meta = STATUS_META[status]
  if (!contrast) return { ...meta, color: colors.legible(meta.color) }
  switch (status) {
    case 'concluida': return { label: meta.label, ...toneStyle(colors, 'successStrong') }
    case 'em_andamento': {
      const blue = colors.legible(meta.color)
      return { label: meta.label, color: blue, bg: colors.alpha(blue, 0.18) }
    }
    default: return { label: meta.label, ...toneStyle(colors, 'warn') }
  }
}

export type Task = {
  id: string
  dayKey: string
  title: string
  time: string
  day: string
  icon: keyof typeof MaterialIcons.glyphMap
  category?: TaskCategory
  /** Set on every task of a repeating series; `repeats` says it in words ("Todo dia, por 4 semanas"). */
  seriesId?: string
  repeats?: string
  /** The person in charge said it is done and a manager still has to confirm it. */
  awaiting?: { uid: string; name: string }
  /** Quem criou a tarefa exige comprovante (foto ou PDF) do responsável sem permissão de concluir. */
  requireProof?: boolean
  /** O comprovante enviado com o aviso de "feita" (o arquivo está no Storage). */
  proof?: { path: string; fileName: string; contentType: string; size: number }
  /** uid de quem criou (só quem criou e quem conclui tarefas vê o comprovante). */
  createdByUid?: string
  /** Set when the task has a user-made category; `category` is then only a fallback. */
  customCategory?: CustomCategory
  /** uid of the responsible circle member (only while they are an active member). */
  assigneeId?: string
  /** That member's current name, for display. */
  assignee?: string
  status?: TaskStatus
  description?: string
  /** Creation moment; undefined/null on the initial seeded tasks. */
  createdAt?: Date | null
  /** Name of who created the task; undefined on the initial seeded tasks. */
  createdBy?: string
}

/** Fields the user fills in the "Nova tarefa" form. */
export type NewTaskInput = {
  title: string
  description?: string
  category: TaskCategory
  /** A user-made category; when set, `category` is 'outro' and only keeps the icon family. */
  customCategory?: CustomCategory
  /** Repeat the task: one task per day it falls on, all created together. */
  recurrence?: Recurrence
  dayKey: string
  day: string
  time: string
  /** uid of the responsible circle member. */
  assigneeId?: string
  /** O responsável (sem permissão de concluir) precisa anexar foto ou PDF para avisar que fez. */
  requireProof?: boolean
}

/** Time slots offered when creating or postponing a task. */
export const TASK_TIMES = [
  '06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
  '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00',
]

/** One circle's entry in the Explore "next tasks" section. */
export type NextTaskEntry = {
  circleId: string
  /** The assisted person's name, shown as the circle tag. */
  circleName: string
  /** Still waiting for this circle's tasks. */
  loading: boolean
  /** The circle's tasks could not be read (e.g. no connection). */
  error: boolean
  /** The circle's next pending task, or null when none is pending. */
  task: Task | null
  done: boolean
  /** Circle members who can be assigned the task. */
  members: FamilyMember[]
  /** The viewer can see but not edit this circle's routine. */
  readOnly: boolean
}

// ─── Saúde ─────────────────────────────────────────────────────────────────────

export type MedicationDoseState = 'tomou' | 'nao-tomou' | 'atrasou'

export type MedicationDose = {
  /** Local calendar day, "YYYY-MM-DD". */
  date: string
  /** Scheduled slot, "HH:MM". */
  time: string
  state: MedicationDoseState
}

export type Medication = {
  id: string
  name: string
  principle: string
  dose: string
  via: string
  /** Dose times in "HH:MM", ascending (on the days the medication is taken). */
  times: string[]
  /** Amount taken at each time ("HH:MM" → units). */
  amounts: Record<string, number>
  /** When it is taken. Medications saved before posology existed read as "todo dia". */
  schedule: Schedule
  /** The day it was registered, "YYYY-MM-DD". */
  createdDay: string
  /** Today's doses to take (empty on a day the medication is not taken). */
  slots: { time: string; amount: number }[]
  /** Next day it is taken, when it is not taken today (null when the treatment is over). */
  nextDue: string | null
  /** Average units taken per day, for estimating how many days the stock lasts. */
  dailyUnits: number
  stock: number
  stockUnit: string
  /** Doses registered today, one per slot at most. */
  today: MedicationDose[]
  /** Doses registered before today (last 7 days), newest first. */
  history: MedicationDose[]
}

/** Fields the user fills in the medication form (create and edit). */
export type MedicationInput = {
  name: string
  principle: string
  dose: string
  via: string
  times: string[]
  amounts: Record<string, number>
  schedule: Schedule
  stock: number
  stockUnit: string
}

/** Stock at or below this many units is flagged as low. */
export const LOW_STOCK_THRESHOLD = 5

/** "Tomei" registered more than this many minutes after the slot counts as late ("atrasou"). */
export const LATE_TOLERANCE_MIN = 60

export const MEDICATION_VIAS = ['oral', 'sublingual', 'injetável', 'inalatória', 'tópica', 'colírio']

/** A health plan card registered for the circle's assisted person. */
export type HealthCard = {
  id: string
  operator: string
  number: string
  code: string
  holder: string
  /** Informações adicionais (opcional). */
  notes: string
  /** Foto da frente e do verso da carteirinha (data URI JPEG), quando há. */
  photoFront?: string
  photoBack?: string
}

export type HealthCardInput = Omit<HealthCard, 'id'>

// ─── Família (círculo de cuidado) ──────────────────────────────────────────────

export type PermissionKey =
  | 'ver-rotina'
  | 'editar-rotina'
  | 'concluir-tarefas'
  | 'ver-saude'
  | 'editar-saude'
  | 'ver-documentos'
  | 'editar-documentos'
  | 'emergencia'
  | 'gerenciar-membros'

export type FamilyMember = {
  id: string
  name: string
  /** Display line: "Filha — Familiar". */
  role: string
  initials: string
  lastAccess: string
  permissions: PermissionKey[]
  /** The viewer's own card. */
  isSelf?: boolean
  /** The viewer may edit or remove this member. */
  editable?: boolean
  circleRole?: CircleRole
  label?: string | null
  /** Digits ("11912345678"), when the member registered one. */
  phone?: string | null
}

/** An open invite as the Familia tab lists it. */
export type InviteSummary = {
  code: string
  /** "Familiar", "Profissional — Geriatra"... */
  roleLabel: string
  /** "23/10" */
  expiresLabel: string
}

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  'ver-rotina': 'Ver rotina',
  'editar-rotina': 'Editar rotina',
  'concluir-tarefas': 'Concluir tarefas',
  'ver-saude': 'Ver saúde',
  'editar-saude': 'Editar saúde',
  'ver-documentos': 'Ver documentos',
  'editar-documentos': 'Editar documentos',
  emergencia: 'Contato de emergência',
  'gerenciar-membros': 'Gerenciar membros',
}

/** A short explanation shown under a permission when it is not obvious. */
export const PERMISSION_HINTS: Partial<Record<PermissionKey, string>> = {
  'ver-documentos':
    'Acesso ao prontuário: exames, receitas e laudos anexados. Dados sensíveis: dê só a quem realmente precisa.',
  'editar-documentos': 'Enviar e excluir documentos do prontuário.',
  'concluir-tarefas':
    'Sem esta permissão, a pessoa só avisa que fez a tarefa que lhe foi atribuída, e quem tem a permissão confirma.',
}

// ─── Círculo de cuidado ──────────────────────────────────────────────────────

/**
 * Role inside a care circle. `titular` is the assisted person WITH an account (a nominal titular
 * has no member doc — it lives only in the circle's `subject`).
 */
export type CircleRole = 'titular' | 'admin' | 'familiar' | 'profissional' | 'observador'

export type MemberStatus = 'pendente' | 'ativo'

export const ALL_PERMISSIONS: PermissionKey[] = [
  'ver-rotina',
  'editar-rotina',
  'concluir-tarefas',
  'ver-saude',
  'editar-saude',
  'ver-documentos',
  'editar-documentos',
  'emergencia',
  'gerenciar-membros',
]

export const CIRCLE_ROLE_LABELS: Record<CircleRole, string> = {
  titular: 'Pessoa assistida',
  admin: 'Administrador',
  familiar: 'Familiar',
  profissional: 'Profissional',
  observador: 'Observador',
}

/** Starting permission set per role; a manager can then adjust each member individually. */
export const ROLE_DEFAULT_PERMISSIONS: Record<CircleRole, PermissionKey[]> = {
  titular: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  familiar: ['ver-rotina', 'editar-rotina', 'concluir-tarefas', 'ver-saude'],
  profissional: ['ver-saude', 'editar-saude'],
  observador: ['ver-rotina'],
}

/** Limits agreed for the MVP (also enforced by the Firestore rules where possible). */
export const CIRCLE_LIMITS = {
  /** Active + pending members. */
  maxMembers: 10,
  maxEmergencyContacts: 3,
  inviteValidityDays: 7,
  /** Circles one account can take part in (active or pending). Mirrors firestore.rules. */
  maxCircles: 5,
}
