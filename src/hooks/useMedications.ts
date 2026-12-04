import { useCallback, useEffect, useRef, useState } from 'react';

import {
  LATE_TOLERANCE_MIN,
  type Medication,
  type MedicationInput,
} from '@/components/care/types';
import * as medications from '@/services/firebase/medications';
import { nextDueDay, scheduleOf, slotsOn, unitsPerDay, type PosologyMed } from '@/services/posology';
import type { MedicationDoc, MedicationDoseDoc } from '@/services/firebase/types';

/** Days (today included) covered by the dose history and the weekly adherence summary. */
const WINDOW_DAYS = 7

/** Local calendar day as "YYYY-MM-DD" (not toISOString, which is UTC). */
function dateKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

function daysAgo(n: number): Date {
  const date = new Date()
  date.setDate(date.getDate() - n)
  return date
}

/** The moment a "HH:MM" slot happens on a "YYYY-MM-DD" day, in local time. */
function slotMoment(date: string, time: string): Date {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  return new Date(y, mo - 1, d, h, mi)
}

/** The posology view of a medication doc (the day it was registered is the first day nothing is expected before). */
function posologyOf(doc: MedicationDoc, today: string): PosologyMed {
  return {
    times: doc.times,
    amounts: doc.amounts,
    schedule: doc.schedule,
    createdDay: doc.createdAt ? dateKey(doc.createdAt.toDate()) : today,
  }
}

function toMedication(doc: MedicationDoc, doses: MedicationDoseDoc[], today: string): Medication {
  const pos = posologyOf(doc, today)
  const own = doses
    .filter((d) => d.medicationId === doc.id)
    .map((d) => ({ date: d.date, time: d.time, state: d.state }))
  return {
    id: doc.id,
    name: doc.name,
    principle: doc.principle,
    dose: doc.dose,
    via: doc.via,
    times: [...doc.times].sort(),
    amounts: doc.amounts ?? {},
    schedule: scheduleOf(pos),
    createdDay: pos.createdDay ?? today,
    slots: slotsOn(pos, today),
    nextDue: slotsOn(pos, today).length ? today : nextDueDay(pos, today),
    dailyUnits: unitsPerDay(pos),
    stock: doc.stock,
    stockUnit: doc.stockUnit,
    today: own.filter((d) => d.date === today),
    history: own
      .filter((d) => d.date < today)
      .sort((a, b) => (a.date === b.date ? b.time.localeCompare(a.time) : b.date.localeCompare(a.date))),
  }
}

/**
 * Taken / expected doses over the last WINDOW_DAYS. A slot is expected once its moment has passed
 * (and the medication already existed then); a slot registered early also counts. Returns null
 * when nothing is expected yet.
 */
function weeklyAdherence(docs: MedicationDoc[], doses: MedicationDoseDoc[]): number | null {
  const now = new Date()
  const byId = new Map(doses.map((d) => [d.id, d]))
  let expected = 0
  let taken = 0
  for (const med of docs) {
    const created = med.createdAt ? med.createdAt.toDate() : new Date(0)
    for (let i = 0; i < WINDOW_DAYS; i++) {
      const day = dateKey(daysAgo(i))
      for (const { time } of slotsOn(posologyOf(med, dateKey(new Date())), day)) {
        const logged = byId.get(medications.doseId(med.id, day, time))
        const slot = slotMoment(day, time)
        if (!logged && (slot > now || slot < created)) continue
        expected++
        if (logged && logged.state !== 'nao-tomou') taken++
      }
    }
  }
  return expected ? Math.round((taken / expected) * 100) : null
}

/**
 * Loads the user's medications and the doses registered in the last week. Dose registration and
 * undo are optimistic (stock included) and roll back on failure; create/update/remove are not
 * (the form needs to know it failed) and throw so the modal can show the error.
 */
/**
 * `circleId` is the circle whose health data to load; pass undefined while the circle is not ready
 * or the member lacks `ver-saude` (the rules deny the read otherwise).
 */
export function useMedications(circleId: string | undefined) {
  const [docs, setDocs] = useState<MedicationDoc[]>([])
  const [doses, setDoses] = useState<MedicationDoseDoc[]>([])
  const [medicationsLoading, setMedicationsLoading] = useState(circleId !== undefined)
  const [medicationsError, setMedicationsError] = useState<string | undefined>(undefined)

  // Dose ids with a write in flight. A fast double tap fires twice before `doses` re-renders, so
  // the state check alone would record the slot (and take the stock) twice.
  const pendingDoseIds = useRef<Set<string>>(new Set())

  // Reset during render when the circle changes (same pattern as CareTasksProvider).
  const [loadedFor, setLoadedFor] = useState(circleId)
  if (loadedFor !== circleId) {
    setLoadedFor(circleId)
    setDocs([])
    setDoses([])
    setMedicationsError(undefined)
    setMedicationsLoading(circleId !== undefined)
  }

  useEffect(() => {
    if (!circleId) return

    let active = true

    Promise.all([
      medications.listMedications(circleId),
      medications.listDosesSince(circleId, dateKey(daysAgo(WINDOW_DAYS - 1))),
    ])
      .then(([loadedMeds, loadedDoses]) => {
        if (!active) return
        setDocs(loadedMeds)
        setDoses(loadedDoses)
      })
      .catch((e) => {
        console.warn('listMedications failed', e)
        if (active) setMedicationsError('Não foi possível carregar os medicamentos.')
      })
      .finally(() => {
        if (active) setMedicationsLoading(false)
      })

    return () => {
      active = false
    }
  }, [circleId])

  const adjustStock = (medicationId: string, delta: number) =>
    setDocs((prev) =>
      prev.map((d) => (d.id === medicationId ? { ...d, stock: Math.max(0, d.stock + delta) } : d))
    )

  /** Register today's `time` slot as taken (on time or late, by the clock) or skipped. */
  const recordDose = useCallback(
    async (medicationId: string, time: string, taken: boolean): Promise<void> => {
      if (!circleId) return
      const med = docs.find((d) => d.id === medicationId)
      if (!med) return

      const now = new Date()
      const date = dateKey(now)
      // Only a dose that is due today can be registered, and it takes its own amount off the stock.
      const slot = slotsOn(posologyOf(med, date), date).find((x) => x.time === time)
      if (!slot) return
      const id = medications.doseId(medicationId, date, time)
      if (pendingDoseIds.current.has(id) || doses.some((d) => d.id === id)) return
      pendingDoseIds.current.add(id)

      const lateAfter = slotMoment(date, time).getTime() + LATE_TOLERANCE_MIN * 60_000
      const state = !taken ? 'nao-tomou' : now.getTime() > lateAfter ? 'atrasou' : 'tomou'
      const stockDecremented = taken && med.stock > 0
      const amount = stockDecremented ? Math.min(slot.amount, med.stock) : 0
      const optimistic: MedicationDoseDoc = {
        id, medicationId, date, time, state, stockDecremented, amount, recordedAt: null,
      }

      setMedicationsError(undefined)
      setDoses((prev) => [...prev, optimistic])
      if (stockDecremented) adjustStock(medicationId, -amount)

      try {
        await medications.recordDose(circleId, { medicationId, date, time, state, stockDecremented, amount })
      } catch (e) {
        console.warn('recordDose failed', e)
        setDoses((prev) => prev.filter((d) => d.id !== id))
        if (stockDecremented) adjustStock(medicationId, amount)
        setMedicationsError('Não foi possível registrar a dose. Tente novamente.')
      } finally {
        pendingDoseIds.current.delete(id)
      }
    },
    [circleId, docs, doses]
  )

  /** Undo today's registration of the `time` slot. */
  const undoDose = useCallback(
    async (medicationId: string, time: string): Promise<void> => {
      if (!circleId) return
      const id = medications.doseId(medicationId, dateKey(new Date()), time)
      const dose = doses.find((d) => d.id === id)
      if (!dose || pendingDoseIds.current.has(id)) return
      pendingDoseIds.current.add(id)

      setMedicationsError(undefined)
      setDoses((prev) => prev.filter((d) => d.id !== id))
      if (dose.stockDecremented) adjustStock(medicationId, dose.amount ?? 1)

      try {
        await medications.undoDose(circleId, dose)
      } catch (e) {
        console.warn('undoDose failed', e)
        setDoses((prev) => [...prev, dose])
        if (dose.stockDecremented) adjustStock(medicationId, -(dose.amount ?? 1))
        setMedicationsError('Não foi possível desfazer o registro. Tente novamente.')
      } finally {
        pendingDoseIds.current.delete(id)
      }
    },
    [circleId, doses]
  )

  const create = useCallback(
    async (input: MedicationInput): Promise<void> => {
      if (!circleId) throw new Error('No signed-in user')
      const created = await medications.createMedication(circleId, input)
      setDocs((prev) => [...prev, created])
    },
    [circleId]
  )

  const update = useCallback(
    async (medicationId: string, input: MedicationInput): Promise<void> => {
      if (!circleId) throw new Error('No signed-in user')
      await medications.updateMedication(circleId, medicationId, input)
      setDocs((prev) => prev.map((d) => (d.id === medicationId ? { ...d, ...input } : d)))
    },
    [circleId]
  )

  const remove = useCallback(
    async (medicationId: string): Promise<void> => {
      if (!circleId) throw new Error('No signed-in user')
      await medications.deleteMedication(circleId, medicationId)
      setDocs((prev) => prev.filter((d) => d.id !== medicationId))
      setDoses((prev) => prev.filter((d) => d.medicationId !== medicationId))
    },
    [circleId]
  )

  const today = dateKey(new Date())

  /** Every dose registered for a medication (the history table fetches it when it is opened). */
  const loadDoseHistory = useCallback(
    async (medicationId: string): Promise<MedicationDoseDoc[]> => {
      if (!circleId) return []
      return medications.listDosesForMedication(circleId, medicationId)
    },
    [circleId]
  )

  return {
    medications: docs.map((d) => toMedication(d, doses, today)),
    medsAdherence: weeklyAdherence(docs, doses),
    medicationsLoading,
    medicationsError,
    recordDose,
    undoDose,
    loadDoseHistory,
    create,
    update,
    remove,
  }
}
