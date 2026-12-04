/**
 * The order of the medication cards in Saúde. Pure (no imports), unit-tested in
 * tests/unit/medication-groups.test.mjs.
 *
 * 1. "Para hoje": medications that still have a dose to take today (not registered yet, overdue ones
 *    included), the one due first at the top;
 * 2. "Estoque baixo": the rest that are running out, the lowest stock first;
 * 3. "Demais medicamentos": everything else, in the order they came.
 */

type MedLike = {
  /** Today's doses to take (none on a day the medication is not taken). */
  slots: { time: string }[]
  stock: number
  today: { time: string }[]
}

export type MedicationGroups<T> = { today: T[]; lowStock: T[]; others: T[] }

/** The earliest dose slot of today that has no registration, or null when all are registered. */
function nextPendingSlot(med: MedLike): string | null {
  const done = new Set(med.today.map((d) => d.time))
  const pending = med.slots.map((x) => x.time).filter((t) => !done.has(t)).sort()
  return pending.length ? pending[0] : null
}

export function groupMedications<T extends MedLike>(meds: T[], lowStockThreshold: number): MedicationGroups<T> {
  const today: { med: T; slot: string }[] = []
  const lowStock: T[] = []
  const others: T[] = []

  for (const med of meds) {
    const slot = nextPendingSlot(med)
    if (slot !== null) today.push({ med, slot })
    else if (med.stock <= lowStockThreshold) lowStock.push(med)
    else others.push(med)
  }

  // Stable sorts: ties keep the incoming order.
  today.sort((a, b) => a.slot.localeCompare(b.slot))
  lowStock.sort((a, b) => a.stock - b.stock)

  return { today: today.map((x) => x.med), lowStock, others }
}
