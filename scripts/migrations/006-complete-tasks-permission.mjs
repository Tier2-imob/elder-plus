import { FieldValue } from 'firebase-admin/firestore'

export const id = '006-complete-tasks-permission'
export const description = 'membros que editam a rotina ganham a permissão concluir-tarefas (como já podiam concluir antes)'

/**
 * Concluding a task used to be part of editing the routine. It is now its own permission
 * (`concluir-tarefas`), so each manager can decide who concludes. To keep everybody able to do what
 * they could do, every member who has `editar-rotina` gets `concluir-tarefas` too; from then on a
 * manager can take it away from one member at a time. Members who only see the routine are left
 * alone. Safe to run again: adding a value already in the list changes nothing.
 *
 * Run this BEFORE publishing the new firestore.rules, which start requiring the permission.
 */
export async function up(db, { dryRun }) {
  const snap = await db.collectionGroup('members').get()
  const todo = snap.docs.filter((d) => {
    if (!d.ref.path.startsWith('circles/')) return false
    const permissions = d.data().permissions
    return Array.isArray(permissions) && permissions.includes('editar-rotina') && !permissions.includes('concluir-tarefas')
  })
  if (dryRun) return todo.length

  for (let i = 0; i < todo.length; i += 400) {
    const batch = db.batch()
    for (const member of todo.slice(i, i + 400)) {
      batch.update(member.ref, { permissions: FieldValue.arrayUnion('concluir-tarefas') })
    }
    await batch.commit()
  }
  return todo.length
}
