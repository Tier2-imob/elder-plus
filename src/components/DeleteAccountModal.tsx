import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useEffect, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'

import { CancelButton, ModalSheet } from '@/components/care/TaskPickers'
import { PasswordInput } from '@/components/PasswordInput'
import { isDeleteConfirmed, summarizePlan, DELETE_CONFIRM_WORD } from '@/services/account-deletion'
import {
  authMethod,
  deleteAccount,
  loadDeletionPlan,
  reauthenticate,
  type PlanEntry,
} from '@/services/firebase/account-deletion'
import { toPtMessage } from '@/services/firebase/auth-errors'
import { Modal, useColors } from '@/theme/theme-context'

const list = (names: string[]) => names.join(', ')

/**
 * "Excluir minha conta": mostra o que será apagado (círculos encerrados e círculos de que a pessoa sai),
 * bloqueia se ela é a única gerente de um círculo que continua, pede a confirmação da identidade (senha ou
 * Google) e uma palavra digitada, e só então apaga. Sem desfazer.
 */
export function DeleteAccountModal({ uid, onClose }: { uid: string; onClose: () => void }) {
  const colors = useColors()
  const method = authMethod()
  const [plan, setPlan] = useState<PlanEntry[] | null>(null)
  const [loadError, setLoadError] = useState<string | undefined>(undefined)
  const [password, setPassword] = useState('')
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)

  useEffect(() => {
    let active = true
    loadDeletionPlan(uid)
      .then((entries) => active && setPlan(entries))
      .catch((e) => active && setLoadError(toPtMessage(e)))
    return () => {
      active = false
    }
  }, [uid])

  const summary = plan ? summarizePlan(plan) : null
  const needsPassword = method === 'password'
  const canDelete =
    !!summary && !summary.isBlocked && !!method && isDeleteConfirmed(typed) && (!needsPassword || password.length > 0) && !busy

  async function handleDelete() {
    if (!canDelete || !method) return
    setBusy(true)
    setError(undefined)
    try {
      setStep('Confirmando sua identidade…')
      await reauthenticate({ method, password })
      await deleteAccount(setStep)
      // Sem navegação: ao acabar, a sessão termina e o app leva para a tela inicial.
    } catch (e) {
      setError(toPtMessage(e))
      setBusy(false)
    }
  }

  const close = () => {
    if (!busy) onClose()
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ModalSheet onClose={close} maxHeight="92%">
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View className="items-center">
              <View className="w-16 h-16 rounded-3xl items-center justify-center mb-4" style={{ backgroundColor: colors.dangerTint(0.1) }}>
                <MaterialIcons name="delete-forever" size={32} color={colors.danger} />
              </View>
              <Text accessibilityRole="header" className="font-hanken-extrabold text-heading text-xl mb-2 text-center">
                Excluir minha conta
              </Text>
            </View>

            {loadError ? (
              <Text accessibilityRole="alert" className="font-hanken-medium text-terracottaDark text-[15px] leading-[22px] text-center my-4">
                {loadError}
              </Text>
            ) : !plan || !summary ? (
              <View className="py-8 items-center">
                <ActivityIndicator color={colors.heading} />
                <Text className="font-hanken text-muted text-sm mt-3">Conferindo seus círculos…</Text>
              </View>
            ) : summary.isBlocked ? (
              <View className="my-3">
                <Text accessibilityRole="alert" className="font-hanken text-ink text-[15px] leading-[22px] mb-3">
                  Você é a única pessoa que gerencia {summary.blocked.length === 1 ? 'o círculo' : 'os círculos'}{' '}
                  <Text className="font-hanken-bold">{list(summary.blocked)}</Text>, que continua com outras pessoas.
                  Antes de excluir a conta, passe a gestão para outra pessoa em Cuidados → Família.
                </Text>
                <CancelButton label="Entendi" minHeight={56} onPress={close} />
              </View>
            ) : (
              <View>
                <Text className="font-hanken-medium text-terracottaDark text-[15px] leading-[22px] text-center mb-4">
                  Isso é definitivo e não pode ser desfeito.
                </Text>

                <Text className="font-hanken text-ink text-[15px] leading-[22px] mb-2">
                  • Seu perfil, sua foto, seus contatos de emergência e suas categorias serão apagados.
                </Text>
                {summary.dissolve.length ? (
                  <Text className="font-hanken text-ink text-[15px] leading-[22px] mb-2">
                    • {summary.dissolve.length === 1 ? 'O círculo' : 'Os círculos'}{' '}
                    <Text className="font-hanken-bold">{list(summary.dissolve)}</Text> será
                    {summary.dissolve.length === 1 ? '' : 'o'} encerrado{summary.dissolve.length === 1 ? '' : 's'} para todos:
                    tarefas, saúde, prontuário (arquivos) e recados serão apagados.
                  </Text>
                ) : null}
                {summary.leave.length ? (
                  <Text className="font-hanken text-ink text-[15px] leading-[22px] mb-2">
                    • Você sai {summary.leave.length === 1 ? 'do círculo' : 'dos círculos'}{' '}
                    <Text className="font-hanken-bold">{list(summary.leave)}</Text>. Seus recados serão apagados;
                    tarefas, medicamentos e documentos que você criou ficam para quem continua cuidando.
                  </Text>
                ) : null}

                {!method ? (
                  <Text className="font-hanken-medium text-terracottaDark text-sm mt-2">
                    Não foi possível identificar como você entrou. Saia e entre de novo para excluir a conta.
                  </Text>
                ) : needsPassword ? (
                  <View className="mt-4">
                    <Text className="font-hanken-medium text-heading text-xs mb-2">Sua senha</Text>
                    <PasswordInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Digite sua senha para confirmar"
                      placeholderTextColor={colors.placeholder}
                      autoComplete="current-password"
                      editable={!busy}
                      accessibilityLabel="Sua senha"
                      className="min-h-[56px] rounded-2xl border-[1.6px] border-hairline bg-field px-4 font-hanken-medium text-[15.5px] text-ink"
                    />
                  </View>
                ) : (
                  <Text className="font-hanken text-muted text-sm leading-5 mt-2">
                    Para confirmar, você vai escolher a sua conta Google de novo.
                  </Text>
                )}

                <Text className="font-hanken-medium text-heading text-xs mb-2 mt-4">
                  Digite {DELETE_CONFIRM_WORD} para confirmar
                </Text>
                <TextInput
                  value={typed}
                  onChangeText={setTyped}
                  placeholder={DELETE_CONFIRM_WORD}
                  placeholderTextColor={colors.placeholder}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  editable={!busy}
                  accessibilityLabel={`Digite ${DELETE_CONFIRM_WORD} para confirmar a exclusão da conta`}
                  className="min-h-[56px] rounded-2xl border-[1.6px] border-hairline bg-field px-4 font-hanken-medium text-[17px] text-ink"
                />

                {error ? (
                  <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" className="font-hanken-medium text-terracottaDark text-[13px] leading-5 text-center mt-3">
                    {error}
                  </Text>
                ) : null}
                {busy ? (
                  <Text accessibilityLiveRegion="polite" className="font-hanken text-muted text-sm text-center mt-3">
                    {step}
                  </Text>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Excluir minha conta definitivamente"
                  accessibilityState={{ busy, disabled: !canDelete }}
                  disabled={!canDelete}
                  onPress={() => void handleDelete()}
                  className="min-h-[56px] items-center justify-center rounded-2xl mt-4 px-4 active:opacity-70"
                  style={{ backgroundColor: canDelete || busy ? colors.danger : colors.dangerTint(0.25) }}
                >
                  {busy ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : (
                    <Text className="font-hanken-bold text-base text-onPrimary">Excluir minha conta</Text>
                  )}
                </Pressable>
                {busy ? null : <CancelButton minHeight={56} onPress={close} />}
              </View>
            )}

            {loadError ? <CancelButton minHeight={56} onPress={close} label="Fechar" /> : null}
          </ScrollView>
        </ModalSheet>
      </KeyboardAvoidingView>
    </Modal>
  )
}
