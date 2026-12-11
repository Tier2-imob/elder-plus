import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'

import type { MedicationDoseDoc } from '@/services/firebase/types'
import { lastDoses, type DoseRow } from '@/services/posology'

import type { Medication } from './types'
import { useColors } from '@/theme/theme-context'

/** "2026-12-02" → "02/12". */
const shortDate = (key: string) => `${key.slice(8)}/${key.slice(5, 7)}`

function Cell({ children, width, align = 'left' }: { children: React.ReactNode; width?: number; align?: 'left' | 'center' }) {
  return (
    <View style={{ width, flex: width ? undefined : 1, alignItems: align === 'center' ? 'center' : 'flex-start' }}>
      {children}
    </View>
  )
}

/** The last 10 doses of a medication as a table: day and time, taken?, late?, and when it was taken. */
function Table({ rows }: { rows: DoseRow[] }) {
  const colors = useColors()
  return (
    <View>
      <View className="flex-row items-center pb-2" style={{ borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <Cell width={96}>
          <Text className="font-hanken-bold text-[12px]" style={{ color: colors.muted }}>Dia e hora</Text>
        </Cell>
        <Cell width={64} align="center">
          <Text className="font-hanken-bold text-[12px]" style={{ color: colors.muted }}>Tomou?</Text>
        </Cell>
        <Cell width={64} align="center">
          <Text className="font-hanken-bold text-[12px]" style={{ color: colors.muted }}>Atraso?</Text>
        </Cell>
        <Cell align="center">
          <Text className="font-hanken-bold text-[12px]" style={{ color: colors.muted }}>Tomou às</Text>
        </Cell>
      </View>

      {rows.map((row) => {
        const took = row.status === 'tomou' || row.status === 'atrasou'
        return (
          <View
            key={`${row.dayKey}_${row.time}`}
            accessible
            accessibilityLabel={`${shortDate(row.dayKey)} às ${row.time}: ${
              took ? (row.status === 'atrasou' ? 'tomou com atraso' : 'tomou') : row.status === 'nao-tomou' ? 'não tomou' : 'sem registro'
            }${row.tookAt ? `, às ${row.tookAt}` : ''}`}
            className="flex-row items-center py-2.5"
            style={{ borderBottomWidth: 1, borderBottomColor: colors.alpha(colors.hairline, 0.6) }}
          >
            <Cell width={96}>
              <Text className="font-hanken-bold text-heading text-[14px]">{shortDate(row.dayKey)}</Text>
              <Text className="font-hanken text-[13px]" style={{ color: colors.muted }}>{row.time}</Text>
            </Cell>
            <Cell width={64} align="center">
              <Text className="font-hanken-bold text-[14px]" style={{ color: took ? colors.success : colors.danger }}>
                {took ? 'Sim' : 'Não'}
              </Text>
              {row.status === 'sem-registro' ? (
                <Text className="font-hanken text-[11px]" style={{ color: colors.muted }}>sem registro</Text>
              ) : null}
            </Cell>
            <Cell width={64} align="center">
              <Text className="font-hanken-bold text-[14px]" style={{ color: row.status === 'atrasou' ? colors.warn : colors.muted }}>
                {took ? (row.status === 'atrasou' ? 'Sim' : 'Não') : '—'}
              </Text>
            </Cell>
            <Cell align="center">
              <Text className="font-hanken-medium text-[14px]" style={{ color: row.tookAt ? colors.ink : colors.muted }}>
                {row.tookAt ?? '—'}
              </Text>
            </Cell>
          </View>
        )
      })}
    </View>
  )
}

/**
 * "Ver histórico": opens the last 10 doses of a medication. The doses are fetched when it is opened
 * (not with the rest of the screen), then laid out against the posology, so a dose nobody registered
 * shows up as "sem registro".
 */
export function DoseHistory({
  medication,
  load,
}: {
  medication: Medication
  /** Every dose registered for the medication. Rejects when it can't be read. */
  load: (medicationId: string) => Promise<MedicationDoseDoc[]>
}) {
  const colors = useColors()
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<DoseRow[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!open) return
    let active = true
    load(medication.id)
      .then((docs) => {
        if (!active) return
        const records = docs.map((d) => ({
          date: d.date,
          time: d.time,
          state: d.state,
          recordedAt: d.recordedAt ? d.recordedAt.toDate() : null,
        }))
        setRows(
          lastDoses(
            { times: medication.times, amounts: medication.amounts, schedule: medication.schedule, createdDay: medication.createdDay },
            records,
            new Date(),
            10
          )
        )
        setError(false)
      })
      .catch((e) => {
        console.warn('loadDoseHistory failed', e)
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [open, load, medication.id, medication.times, medication.amounts, medication.schedule, medication.createdDay])

  return (
    <View className="mt-3">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? 'Esconder o histórico das últimas doses' : 'Ver o histórico das últimas 10 doses'}
        onPress={() => setOpen((v) => !v)}
        className="min-h-[44px] flex-row items-center gap-2 active:opacity-60"
      >
        <MaterialIcons name="history" size={20} color={colors.heading} />
        <Text className="flex-1 font-hanken-bold text-heading text-[14px]">
          {open ? 'Esconder o histórico' : 'Ver histórico das últimas 10 doses'}
        </Text>
        <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={22} color={colors.muted} />
      </Pressable>

      {open ? (
        <View className="mt-1">
          {error ? (
            <Text className="font-hanken-medium text-terracottaDark text-[13px] py-2">
              Não foi possível carregar o histórico. Verifique sua conexão.
            </Text>
          ) : rows === null ? (
            <ActivityIndicator size="small" color={colors.heading} />
          ) : rows.length === 0 ? (
            <Text className="font-hanken text-muted text-[14px] py-2">Ainda não há doses para mostrar.</Text>
          ) : (
            <Table rows={rows} />
          )}
        </View>
      ) : null}
    </View>
  )
}
