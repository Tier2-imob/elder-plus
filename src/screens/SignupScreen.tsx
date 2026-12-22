import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PasswordInput } from "@/components/PasswordInput";
import { checkOptionalContact } from "@/services/emergency-contacts";
import { maskInput, maskPhone, parsePhone } from "@/services/person-data";

import type { AccountRole } from "@/components/types";
import { ROLE_CONTEXT } from "@/constants/constants";
import { passwordProblem } from "@/services/password-policy";
import { useColors } from '@/theme/theme-context'

export function SignupScreen({
  role,
  onBack,
  onOpenTerms,
  onOpenPrivacy,
  onContinue,
  onGoogle,
  topInset = 0,
  submitting = false,
  errorMessage,
}: {
  role: AccountRole;
  onBack: () => void;
  /** Abrem os textos legais (Termos de Uso e Política de Privacidade). */
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
  onContinue: (input: {
    name: string;
    email: string;
    password: string;
    acceptedTerms: boolean;
    /** Only when the optional emergency contact was filled in (name and phone, phone as digits). */
    emergencyContact?: { name: string; phone: string; relation: string };
  }) => void;
  /** Only called with the terms accepted (the screen shows the terms error otherwise). */
  onGoogle: (input: {
    acceptedTerms: boolean;
    emergencyContact?: { name: string; phone: string; relation: string };
  }) => void | Promise<void>;
  topInset?: number;
  submitting?: boolean;
  errorMessage?: string;
}) {
  const colors = useColors()
  const bottomInset = useSafeAreaInsets().bottom;
  const context = ROLE_CONTEXT[role];
  const isNavy = context.tone === "navy";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  // Optional: left empty, the account is created as if the person had chosen not to give a contact.
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  // A field shows its error once the user leaves it, or after a submit attempt (covers untouched fields).
  const [touched, setTouched] = useState({ name: false, email: false, password: false });
  const [attempted, setAttempted] = useState(false);
  // "Continuar com Google" only needs the terms (and the contact, if filled in): it must not reveal the e-mail/password errors.
  const [googleAttempted, setGoogleAttempted] = useState(false);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const errors = useMemo(() => {
    const trimmedEmail = email.trim();
    return {
      name: name.trim().length > 1 ? undefined : "Digite seu nome, com pelo menos 2 letras.",
      email: !trimmedEmail
        ? "Digite seu e-mail."
        : /\S+@\S+\.\S+/.test(trimmedEmail)
          ? undefined
          : "Esse e-mail não parece válido. Ex: nome@email.com",
      password: passwordProblem(password),
      terms: accepted ? undefined : "Para continuar, aceite os Termos de Uso e a Política de Privacidade.",
    };
  }, [name, email, password, accepted]);
  const parsedEmergencyPhone = parsePhone(emergencyPhone);
  const emergencyStatus = checkOptionalContact(
    emergencyName,
    parsedEmergencyPhone.value ?? null,
    emergencyPhone
  );
  const emergencyError =
    emergencyStatus === "incomplete"
      ? "Preencha o nome e o telefone do contato, ou deixe os dois em branco."
      : undefined;
  // The contact the form gives, or nothing when both fields are empty.
  const emergencyContact =
    emergencyStatus === "ok" && parsedEmergencyPhone.value
      ? { name: emergencyName.trim(), phone: parsedEmergencyPhone.value, relation: "" }
      : undefined;
  const isValid = !errors.name && !errors.email && !errors.password && !errors.terms && !emergencyError;
  const canContinue = isValid && !submitting;
  const visibleError = (field: "name" | "email" | "password") =>
    touched[field] || attempted ? errors[field] : undefined;
  const nameError = visibleError("name");
  const emailError = visibleError("email");
  const passwordError = visibleError("password");
  const termsError = attempted || googleAttempted ? errors.terms : undefined;
  const showEmergencyError = attempted || googleAttempted;

  // "Continuar com Google" also creates the account, so it needs the same explicit consent.
  function handleGoogle() {
    if (submitting) return;
    if (!accepted || emergencyError) {
      setGoogleAttempted(true);
      return;
    }
    onGoogle({ acceptedTerms: true, emergencyContact });
  }

  function handleContinue() {
    if (submitting) return;
    setAttempted(true);
    if (!isValid) return;
    onContinue({ name: name.trim(), email: email.trim(), password, acceptedTerms: true, emergencyContact });
  }

  return (
    <View className="flex-1 bg-page w-full h-full">
      {/* Rolável: com os erros de validação o formulário cresce e os campos de baixo ficariam inalcançáveis. */}
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingTop: topInset + 16, paddingBottom: bottomInset + 28 }}
      >
      <View className="px-6">
        <View className="flex-row items-center justify-between mb-7">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            onPress={onBack}
            className="w-[42px] h-[42px] rounded-full items-center justify-center bg-surface border border-hairline active:opacity-70"
          >
            <MaterialIcons name="arrow-back" size={20} color={colors.heading} />
          </Pressable>

          <View className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${isNavy ? "bg-primary/10" : "bg-terracotta/10"}`}>
            <View className="w-[7px] h-[7px] rounded-full bg-terracotta" />
            <Text className={`font-hanken-medium text-[12px] ${isNavy ? "text-heading" : "text-notice"}`}>
              {context.label}
            </Text>
          </View>
        </View>

        <Text className="font-hanken-extrabold text-heading text-2xl leading-8 mb-2.5">Como podemos te chamar?</Text>
        <Text className="font-hanken text-muted text-sm leading-5 mb-7 max-w-[280px]">
          Usamos seu nome para personalizar sua experiência. O resto do perfil você completa quando quiser.
        </Text>

        <Text className="font-hanken-medium text-heading text-xs mb-2">Seu nome</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Ex: Fernanda Ramos"
          placeholderTextColor={colors.placeholder}
          autoFocus
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
          onSubmitEditing={() => emailRef.current?.focus()}
          accessibilityLabel="Seu nome"
          accessibilityHint={nameError}
          className={`min-h-[56px] rounded-2xl border-[1.6px] ${nameError ? "border-terracotta" : "border-hairline"} bg-field px-4 font-hanken-medium text-[15.5px] text-ink`}
        />
        {nameError ? (
          <Text className="font-hanken-medium text-terracottaDark text-xs mt-2">{nameError}</Text>
        ) : (
          <Text className="font-hanken text-muted text-xs mt-2">{context.nameHint}</Text>
        )}

        <Text className="font-hanken-medium text-heading text-xs mb-2 mt-5">Seu e-mail</Text>
        <TextInput
          ref={emailRef}
          value={email}
          onChangeText={setEmail}
          placeholder="Ex: fernanda@email.com"
          placeholderTextColor={colors.placeholder}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          // iOS uses the "username" field as the login of the saved credential.
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
          onSubmitEditing={() => passwordRef.current?.focus()}
          accessibilityLabel="Seu e-mail"
          accessibilityHint={emailError}
          className={`min-h-[56px] rounded-2xl border-[1.6px] ${emailError ? "border-terracotta" : "border-hairline"} bg-field px-4 font-hanken-medium text-[15.5px] text-ink`}
        />
        {emailError ? <Text className="font-hanken-medium text-terracottaDark text-xs mt-2">{emailError}</Text> : null}

        <Text className="font-hanken-medium text-heading text-xs mb-2 mt-5">Sua senha</Text>
        <PasswordInput
          ref={passwordRef}
          value={password}
          onChangeText={setPassword}
          placeholder="Pelo menos 8 caracteres"
          placeholderTextColor={colors.placeholder}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
          onSubmitEditing={handleContinue}
          accessibilityLabel="Sua senha"
          accessibilityHint={passwordError}
          className={`min-h-[56px] rounded-2xl border-[1.6px] ${passwordError ? "border-terracotta" : "border-hairline"} bg-field px-4 font-hanken-medium text-[15.5px] text-ink`}
        />
        {passwordError ? (
          <Text className="font-hanken-medium text-terracottaDark text-xs mt-2">{passwordError}</Text>
        ) : null}

        {/* Contato de emergência (opcional): vazio, a conta nasce como se a pessoa tivesse optado por não dar. */}
        <Text className="font-hanken-medium text-heading text-xs mb-1 mt-6">
          Contato de emergência <Text className="font-hanken text-muted">(opcional)</Text>
        </Text>
        <Text className="font-hanken text-muted text-xs leading-[17px] mb-3">
          Alguém para chamar em caso de urgência. Só você vê. Se preferir, deixe em branco e cadastre depois.
        </Text>
        <TextInput
          value={emergencyName}
          onChangeText={setEmergencyName}
          placeholder="Nome do contato"
          placeholderTextColor={colors.placeholder}
          autoCapitalize="words"
          returnKeyType="next"
          accessibilityLabel="Nome do contato de emergência (opcional)"
          className="min-h-[56px] rounded-2xl border-[1.6px] border-hairline bg-field px-4 font-hanken-medium text-[15.5px] text-ink"
        />
        <TextInput
          value={emergencyPhone}
          onChangeText={(text) => setEmergencyPhone((prev) => maskInput(prev, text, maskPhone))}
          placeholder="Telefone com DDD"
          placeholderTextColor={colors.placeholder}
          keyboardType="phone-pad"
          returnKeyType="done"
          accessibilityLabel="Telefone do contato de emergência, com DDD (opcional)"
          accessibilityHint={showEmergencyError ? emergencyError : undefined}
          className={`min-h-[56px] rounded-2xl border-[1.6px] ${showEmergencyError && emergencyError ? "border-terracotta" : "border-hairline"} bg-field px-4 font-hanken-medium text-[15.5px] text-ink mt-2`}
        />
        {showEmergencyError && emergencyError ? (
          <Text className="font-hanken-medium text-terracottaDark text-xs mt-2">{emergencyError}</Text>
        ) : null}
      </View>

      <View className="px-6 pt-6 mt-auto">
        {errorMessage ? (
          <Text className="font-hanken-medium text-terracottaDark text-[13px] text-center mb-3">{errorMessage}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continuar"
          // Only blocked while submitting: pressing with invalid fields reveals what is missing.
          disabled={submitting}
          onPress={handleContinue}
          className={`min-h-[56px] rounded-2xl flex-row items-center justify-center gap-2.5 ${
            canContinue ? "bg-primary active:opacity-90" : "bg-hairline"
          }`}
        >
          <Text className={`font-hanken-bold text-base ${canContinue ? "text-onPrimary" : "text-terracottaDark"}`}>Continuar</Text>
          {submitting ? (
            <ActivityIndicator size="small" color={canContinue ? colors.onPrimary : colors.muted} />
          ) : (
            <MaterialIcons name="arrow-forward" size={19} color={canContinue ? colors.onPrimary : colors.muted} />
          )}
        </Pressable>

        <View className="flex-row items-center my-4">
          <View className="flex-1 h-px bg-hairline" />
          <Text className="font-hanken text-muted text-xs mx-3">ou</Text>
          <View className="flex-1 h-px bg-hairline" />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continuar com Google"
          accessibilityHint={accepted ? undefined : "Aceite os Termos de Uso e a Política de Privacidade antes"}
          disabled={submitting}
          onPress={handleGoogle}
          className="min-h-[56px] rounded-2xl flex-row items-center justify-center gap-2.5 bg-primary active:opacity-90"
        >
          <MaterialIcons name="account-circle" size={20} color={colors.onPrimary} />
          <Text className="font-hanken-bold text-onPrimary text-base">Continuar com Google</Text>
        </Pressable>

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: accepted }}
          accessibilityLabel="Aceito os Termos de Uso e a Política de Privacidade do Elder+"
          onPress={() => setAccepted((prev) => !prev)}
          className="flex-row items-start gap-2.5 mt-4 px-1 active:opacity-70"
        >
          <View
            className={`w-[22px] h-[22px] rounded-[7px] items-center justify-center border-[1.6px] mt-px ${
              accepted ? "bg-primary border-primary" : termsError ? "bg-surface border-terracotta" : "bg-surface border-hairline"
            }`}
          >
            {accepted ? <MaterialIcons name="check" size={15} color={colors.onPrimary} /> : null}
          </View>
          <Text className="flex-1 font-hanken text-muted text-[12px] leading-[17px]">
            Li e aceito os{" "}
            <Text accessibilityRole="link" onPress={onOpenTerms} className="font-hanken-bold text-terracottaDark underline">
              Termos de Uso
            </Text>{" "}
            e a{" "}
            <Text accessibilityRole="link" onPress={onOpenPrivacy} className="font-hanken-bold text-terracottaDark underline">
              Política de Privacidade
            </Text>{" "}
            do Elder+.
          </Text>
        </Pressable>
        {termsError ? (
          <Text className="font-hanken-medium text-terracottaDark text-xs mt-2 px-1">{termsError}</Text>
        ) : null}
      </View>
      </ScrollView>
    </View>
  );
}
