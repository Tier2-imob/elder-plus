import { FieldValue } from 'firebase-admin/firestore'

export const id = '007-documents-permissions'
export const description = 'titulares e administradores ganham as permissões do prontuário (ver-documentos e editar-documentos)'

/**
 * O prontuário (documentos no Storage) tem permissões próprias: `ver-documentos` e
 * `editar-documentos`. Círculos novos já dão as duas ao criador, ao titular e aos administradores,
 * mas os membros que já existiam não as têm — e quem gerencia não pode alterar as próprias
 * permissões. Esta migração dá as duas a todo membro `titular` ou `admin` de círculos existentes.
 * Familiares, profissionais e observadores NÃO recebem: quem gerencia decide, um a um.
 * Segura para rodar de novo: acrescentar um valor que já está na lista não muda nada.
 */
export async function up(db, { dryRun }) {
  const snap = await db.collectionGroup('members').get()
  const todo = snap.docs.filter((d) => {
    if (!d.ref.path.startsWith('circles/')) return false
    const data = d.data()
    if (data.role !== 'titular' && data.role !== 'admin') return false
    const permissions = Array.isArray(data.permissions) ? data.permissions : []
    return !(permissions.includes('ver-documentos') && permissions.includes('editar-documentos'))
  })
  if (dryRun) return todo.length

  for (let i = 0; i < todo.length; i += 400) {
    const batch = db.batch()
    for (const member of todo.slice(i, i + 400)) {
      batch.update(member.ref, { permissions: FieldValue.arrayUnion('ver-documentos', 'editar-documentos') })
    }
    await batch.commit()
  }
  return todo.length
}
