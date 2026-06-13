import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../src/api/client";
import { useColors } from "../src/theme/ThemeContext";
import { radialPageBackground } from "../src/theme/legacyStyles";
import { MutedText } from "../src/components/MutedText";

export default function ForgotPasswordScreen() {
  const colors = useColors();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const data = await apiFetch<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
      });
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, radialPageBackground(colors.bg, colors.gradientStart)]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.inner}>
        <View style={[styles.logoWrap, { backgroundColor: `${colors.accent}18` }]}>
          <Ionicons name="mail-outline" size={32} color={colors.accent} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Forgot password</Text>
        <MutedText style={styles.subtitle}>
          Enter your email and we will send a reset link if an account exists.
        </MutedText>

        <View style={[styles.form, { backgroundColor: colors.panel, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={submit}
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
            ]}
          />

          {message ? <MutedText style={{ color: colors.accent }}>{message}</MutedText> : null}
          {error ? <MutedText error>{error}</MutedText> : null}

          <Pressable
            onPress={submit}
            disabled={submitting || !email.trim()}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.buttonBg,
                opacity: submitting || !email.trim() ? 0.6 : pressed ? 0.9 : 1,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.buttonText} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.buttonText }]}>Send reset link</Text>
            )}
          </Pressable>
        </View>

        <MutedText style={styles.switch}>
          <Link href="/login" style={{ color: colors.accent, fontWeight: "700" }}>
            Back to sign in
          </Link>
        </MutedText>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inner: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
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
  },
  subtitle: { textAlign: "center", marginBottom: 4 },
  form: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  label: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  button: {
    marginTop: 8,
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontSize: 16, fontWeight: "700" },
  switch: { textAlign: "center" },
});
