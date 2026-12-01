/**
 * Rules for the user's own task categories (a name and a color). Pure, unit-tested in
 * tests/unit/task-categories.test.mjs.
 */

export const CATEGORY_NAME_MAX = 24

/** How many categories one account can keep. */
export const MAX_CUSTOM_CATEGORIES = 20

/** Lowercase without accents or extra spaces, to tell whether two names are the same. */
export function sameName(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * The error to show for a category name, or undefined when it is fine. The name needs at least 2
 * letters, cannot repeat a built-in category or another of the user's, and the account has a limit.
 * `selfId` is the category being edited, which does not collide with itself.
 */
export function validateCategoryName(
  label: string,
  builtinLabels: string[],
  existing: { id: string; label: string }[],
  selfId?: string
): string | undefined {
  const name = label.trim().replace(/\s+/g, ' ')
  if (name.length < 2) return 'Digite o nome da categoria, com pelo menos 2 letras.'
  if (builtinLabels.some((b) => sameName(b) === sameName(name))) return 'Já existe uma categoria com este nome.'
  const others = existing.filter((c) => c.id !== selfId)
  if (others.some((c) => sameName(c.label) === sameName(name))) return 'Já existe uma categoria com este nome.'
  if (!selfId && existing.length >= MAX_CUSTOM_CATEGORIES) {
    return `Você já tem ${MAX_CUSTOM_CATEGORIES} categorias. Exclua uma para criar outra.`
  }
  return undefined
}
