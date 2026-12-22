import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { AccountRole } from '@/components/types'
import { SignupScreen } from '@/screens/SignupScreen'
import { toPtMessage } from '@/services/firebase/auth-errors'
import { useAccount } from '@/state/account-context'

export default function Signup() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { role: rawRole } = useLocalSearchParams<{ role?: string }>()
  const { signUp, signInWithGoogle } = useAccount()

  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)

  const role: AccountRole = rawRole === 'elder' ? 'elder' : 'family'

  async function handleContinue({
    name,
    email,
    password,
    acceptedTerms,
    emergencyContact,
  }: {
    name: string
    email: string
    password: string
    acceptedTerms: boolean
    emergencyContact?: { name: string; phone: string; relation: string }
  }) {
    setSubmitting(true)
    setErrorMessage(undefined)
    try {
      // No navigation here. signUp succeeds, account becomes non-null, and
      // RootNavigator (the single redirect owner) replaces to /explore.
      await signUp({ name, role, email, password, acceptedTerms, emergencyContact })
    } catch (e) {
      setErrorMessage(toPtMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogle({
    acceptedTerms,
    emergencyContact,
  }: {
    acceptedTerms: boolean
    emergencyContact?: { name: string; phone: string; relation: string }
  }) {
    setSubmitting(true)
    setErrorMessage(undefined)
    try {
      // No navigation here — RootNavigator redirects once account becomes non-null.
      await signInWithGoogle({ mode: 'signup', role, acceptedTerms, emergencyContact })
    } catch (e) {
      // A user-cancelled Google flow is not an error — swallow the sentinel silently.
      if (e && typeof e === 'object' && (e as { code?: string }).code === 'app/google-cancelled') {
        setErrorMessage(undefined)
      } else {
        setErrorMessage(toPtMessage(e))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SignupScreen
      role={role}
      topInset={insets.top}
      onBack={() => router.back()}
      onOpenTerms={() => router.push('/terms')}
      onOpenPrivacy={() => router.push('/privacy')}
      onContinue={handleContinue}
      onGoogle={handleGoogle}
      submitting={submitting}
      errorMessage={errorMessage}
    />
  );
}
