import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../src/api/client";
import { useAuth } from "../src/theme/AuthContext";
import { useClientApp } from "../src/theme/ClientAppContext";
import { useColors } from "../src/theme/ThemeContext";
import { radialPageBackground } from "../src/theme/legacyStyles";
import { MutedText } from "../src/components/MutedText";
import { LegalFooterLinks } from "../src/components/legal/LegalDocumentScreen";
import type { LoginResponse } from "../src/lib/authTypes";
import {
  setStoredAuthToken,
  setStoredRefreshToken,
} from "../src/lib/authStorage";
import { notifyAuthSessionChanged } from "../src/lib/authEvents";
import { getCoachPortalSlugFromHost, isCoachPortalHost } from "../src/lib/coachPortal";
import { PASSWORD_HINT, validatePasswordClient } from "../src/lib/passwordValidation";
import { clearOnboardingFlag } from "../src/lib/onboardingStorage";

export default function SignupScreen() {
  const colors = useColors();
  const { config } = useClientApp();
  const router = useRouter();
  const { refreshUser } = useAuth();
  const onCoachPortal = Platform.OS === "web" && isCoachPortalHost();
  const signupTitle = config?.branding.appName ?? "YourPT.app";
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [coachCode, setCoachCode] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    const passwordError = validatePasswordClient(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (!acceptTerms) {
      setError("Accept the Terms and Privacy Policy to continue.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const portalSlug = getCoachPortalSlugFromHost();
      const data = await apiFetch<LoginResponse & { coachCode?: string | null }>(
        "/auth/register",
        {
          method: "POST",
          body: {
            role: "user",
            username: username.trim(),
            email: email.trim(),
            password,
            displayName: displayName.trim() || undefined,
            coachCode: coachCode.trim() || undefined,
            acceptTerms: true,
            client: "native",
            ...(portalSlug ? { portalSlug } : {}),
          },
        }
      );
      await setStoredAuthToken(data.token);
      if (data.refreshToken) {
        await setStoredRefreshToken(data.refreshToken);
      }
      await refreshUser();
      notifyAuthSessionChanged();
      await clearOnboardingFlag(data.user.id);
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit =
    Boolean(username.trim() && email.trim() && password && confirmPassword && acceptTerms) &&
    !submitting;

  return (
    <KeyboardAvoidingView
      style={[styles.screen, radialPageBackground(colors.bg, colors.gradientStart)]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.inner}>
        <View style={[styles.logoWrap, { backgroundColor: `${colors.accent}18` }]}>
          <Ionicons name="person-add-outline" size={32} color={colors.accent} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Join {signupTitle}</Text>
        <MutedText style={styles.subtitle}>Free for members — track workouts and nutrition</MutedText>

        <View style={[styles.form, { backgroundColor: colors.panel, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Display name</Text>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="words"
            style={[styles.input, inputStyle(colors)]}
          />

          <Text style={[styles.label, { color: colors.muted }]}>Username</Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, inputStyle(colors)]}
          />

          <Text style={[styles.label, { color: colors.muted }]}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, inputStyle(colors)]}
          />

          <Text style={[styles.label, { color: colors.muted }]}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            style={[styles.input, inputStyle(colors)]}
          />
          <MutedText style={{ fontSize: 12, marginTop: -4 }}>{PASSWORD_HINT}</MutedText>

          <Text style={[styles.label, { color: colors.muted }]}>Confirm password</Text>
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            autoCapitalize="none"
            style={[styles.input, inputStyle(colors)]}
          />

          {onCoachPortal ? (
            <MutedText>
              You are joining your coach&apos;s app on this portal — no coach code needed.
            </MutedText>
          ) : (
            <>
              <Text style={[styles.label, { color: colors.muted }]}>Coach code (optional)</Text>
              <TextInput
                value={coachCode}
                onChangeText={setCoachCode}
                autoCapitalize="characters"
                autoCorrect={false}
                placeholder="Link to your coach"
                placeholderTextColor={colors.muted}
                style={[styles.input, inputStyle(colors)]}
              />
            </>
          )}

          <Pressable
            onPress={() => setAcceptTerms((v) => !v)}
            style={styles.termsRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptTerms }}
          >
            <Ionicons
              name={acceptTerms ? "checkbox" : "square-outline"}
              size={22}
              color={acceptTerms ? colors.accent : colors.muted}
            />
            <Text style={[styles.termsText, { color: colors.text }]}>
              I agree to the{" "}
              <Link href="/legal/terms" style={{ color: colors.accent, fontWeight: "700" }}>
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/legal/privacy" style={{ color: colors.accent, fontWeight: "700" }}>
                Privacy Policy
              </Link>
            </Text>
          </Pressable>

          {error ? <MutedText error>{error}</MutedText> : null}

          <Pressable
            onPress={submit}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.buttonBg,
                opacity: !canSubmit ? 0.6 : pressed ? 0.9 : 1,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.buttonText} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.buttonText }]}>Sign up</Text>
            )}
          </Pressable>
        </View>

        <MutedText style={styles.switch}>
          Already have an account?{" "}
          <Link href="/login" style={{ color: colors.accent, fontWeight: "700" }}>
            Sign in
          </Link>
        </MutedText>
        <LegalFooterLinks />
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function inputStyle(colors: ReturnType<typeof useColors>) {
  return {
    color: colors.text,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
  };
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  inner: {
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 24,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
    gap: 12,
  },
  logoWrap: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.4,
  },
  subtitle: { textAlign: "center" },
  form: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  termsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 6,
  },
  termsText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  button: {
    marginTop: 8,
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  switch: {
    textAlign: "center",
  },
});
