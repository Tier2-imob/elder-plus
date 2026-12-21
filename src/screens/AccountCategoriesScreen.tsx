import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'

import { AccountSubHeader } from '@/components/AccountSubHeader'
import { CategoryModal } from '@/components/care/CategoryModal'
import { useColors } from '@/theme/theme-context'

type Category = { id: string; label: string; color: string }

/** "Minhas categorias": the task categories the user made, to create, edit or delete. */
export function AccountCategoriesScreen({
  categories,
  topInset = 0,
  onCreate,
  onUpdate,
  onDelete,
  onBack,
}: {
  categories: Category[]
  topInset?: number
  /** Create/update/delete reject on failure so the form can show the error. */
  onCreate: (fields: { label: string; color: string }) => Promise<void>
  onUpdate: (id: string, fields: { label: string; color: string }) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onBack: () => void
}) {
  const colors = useColors()
  // 'new' = create form; a category = edit form for it; null = closed.
  const [form, setForm] = useState<Category | 'new' | null>(null)

  return (
    <View className="flex-1 bg-page">
      <ScrollView contentContainerStyle={{ paddingTop: topInset + 16, paddingHorizontal: 24, paddingBottom: 32 }}>
        <AccountSubHeader
          title="Minhas categorias"
          description="As categorias que você cria ao montar uma tarefa. Editar ou excluir aqui vale para as próximas tarefas; as que já existem mantêm a categoria que tinham."
          onBack={onBack}
        />

        {categories.length === 0 ? (
          <Text className="font-hanken text-muted text-[15px] mb-4">Você ainda não criou nenhuma categoria.</Text>
        ) : (
          categories.map((category) => (
            <View
              key={category.id}
              className="flex-row items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 mb-2"
              style={{ minHeight: 60 }}
            >
              <View className="w-4 h-4 rounded-full" style={{ backgroundColor: colors.legible(category.color) }} />
              <Text className="flex-1 font-hanken-bold text-heading text-[16px]" numberOfLines={1}>
                {category.label}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Editar a categoria ${category.label}`}
                onPress={() => setForm(category)}
                hitSlop={8}
                className="w-11 h-11 items-center justify-center rounded-full active:opacity-60"
              >
                <MaterialIcons name="edit" size={20} color={colors.heading} />
              </Pressable>
            </View>
          ))
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Criar nova categoria de tarefa"
          onPress={() => setForm('new')}
          className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl border border-dashed mt-2 active:opacity-70"
          style={{ borderColor: colors.primary, backgroundColor: colors.tint(0.04) }}
        >
          <MaterialIcons name="add" size={20} color={colors.heading} />
          <Text className="font-hanken-bold text-base text-heading">Nova categoria</Text>
        </Pressable>
      </ScrollView>

      {form === 'new' ? (
        <CategoryModal existing={categories} onClose={() => setForm(null)} onSubmit={onCreate} />
      ) : form ? (
        <CategoryModal
          category={form}
          existing={categories}
          onClose={() => setForm(null)}
          onSubmit={(fields) => onUpdate(form.id, fields)}
          onDelete={() => onDelete(form.id)}
        />
      ) : null}
    </View>
  )
}
