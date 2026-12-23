/** Fuso do Elder+: todos os horários de tarefas e medicamentos são de Brasília. */
export const TIME_ZONE = 'America/Sao_Paulo'

export type LocalParts = { dayKey: string; minutes: number; hour: number }

/** Dia ("AAAA-MM-DD"), minuto do dia e hora de um instante no fuso de Brasília. */
export function localParts(date: Date, timeZone: string = TIME_ZONE): LocalParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  const hour = Number(get('hour'))
  return { dayKey: `${get('year')}-${get('month')}-${get('day')}`, minutes: hour * 60 + Number(get('minute')), hour }
}

/** "HH:MM" → minutos do dia, ou null se não for um horário válido. */
export function parseMinutes(time: unknown): number | null {
  if (typeof time !== 'string') return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim())
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  return h <= 23 && m <= 59 ? h * 60 + m : null
}
