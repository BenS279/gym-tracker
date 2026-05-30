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
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../src/theme/AuthContext";
import { useColors } from "../src/theme/ThemeContext";
import { radialPageBackground } from "../src/theme/legacyStyles";
import { MutedText } from "../src/components/MutedText";

export default function LoginScreen() {
  const colors = useColors();
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    setError("");
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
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
          <Ionicons name="barbell" size={36} color={colors.accent} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Gym Tracker</Text>
        <MutedText style={styles.subtitle}>Sign in to continue</MutedText>

        <View style={[styles.form, { backgroundColor: colors.panel, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Username</Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="dev or ben"
            placeholderTextColor={colors.muted}
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
            ]}
          />

          <Text style={[styles.label, { color: colors.muted }]}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            placeholder="Password"
            placeholderTextColor={colors.muted}
            onSubmitEditing={submit}
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
            ]}
          />

          {error ? <MutedText error>{error}</MutedText> : null}

          <Pressable
            onPress={submit}
            disabled={submitting || !username.trim() || !password}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.buttonBg,
                opacity: submitting || !username.trim() || !password ? 0.6 : pressed ? 0.9 : 1,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.buttonText} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.buttonText }]}>Sign in</Text>
            )}
          </Pressable>
        </View>

        <View style={[styles.hintBox, { borderColor: colors.border, backgroundColor: colors.pillBg }]}>
          <MutedText style={styles.hintTitle}>Test accounts</MutedText>
          <MutedText>dev / dev123 — existing app data</MutedText>
          <MutedText>ben / ben123 — empty account</MutedText>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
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
    marginBottom: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.4,
  },
  subtitle: {
    textAlign: "center",
    marginBottom: 8,
  },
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
  hintBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
    marginTop: 4,
  },
  hintTitle: {
    fontWeight: "700",
    marginBottom: 2,
  },
});
