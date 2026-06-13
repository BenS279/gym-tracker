import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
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
import { useAuth } from "../src/theme/AuthContext";
import { useClientApp } from "../src/theme/ClientAppContext";
import { useColors } from "../src/theme/ThemeContext";
import { radialPageBackground } from "../src/theme/legacyStyles";
import { MutedText } from "../src/components/MutedText";
import { LegalFooterLinks } from "../src/components/legal/LegalDocumentScreen";
import { IosAddToHomePrompt } from "../src/components/IosAddToHomePrompt";

export default function LoginScreen() {
  const colors = useColors();
  const { config, loading: portalLoading, portalError, isCoachPortal } = useClientApp();
  const { login } = useAuth();
  const loginTitle = config?.login.title ?? config?.branding.appName ?? "YourPT.app";
  const loginSubtitle = config?.login.subtitle ?? "Sign in to continue";
  const logoDataUrl = config?.branding.logoDataUrl;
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

  if (isCoachPortal && portalLoading && !config) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (isCoachPortal && portalError && !config) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: colors.bg }]}>
        <Text style={[styles.title, { color: colors.text }]}>Portal not found</Text>
        <MutedText style={styles.subtitle}>{portalError}</MutedText>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, radialPageBackground(colors.bg, colors.gradientStart)]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.inner}>
        <View style={[styles.logoWrap, { backgroundColor: `${colors.accent}18` }]}>
          {logoDataUrl ? (
            <Image source={{ uri: logoDataUrl }} style={styles.logoImage} />
          ) : (
            <Ionicons name="barbell" size={36} color={colors.accent} />
          )}
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{loginTitle}</Text>
        <MutedText style={styles.subtitle}>{loginSubtitle}</MutedText>

        <View style={[styles.form, { backgroundColor: colors.panel, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Username</Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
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

        <MutedText style={styles.switch}>
          <Link href="/forgot-password" style={{ color: colors.accent, fontWeight: "600" }}>
            Forgot password?
          </Link>
        </MutedText>
        <MutedText style={styles.switch}>
          No account?{" "}
          <Link href="/signup" style={{ color: colors.accent, fontWeight: "700" }}>
            Sign up
          </Link>
        </MutedText>

        <LegalFooterLinks />
      </View>
      <IosAddToHomePrompt />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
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
    overflow: "hidden",
  },
  logoImage: {
    width: 72,
    height: 72,
    resizeMode: "contain",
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
  switch: {
    textAlign: "center",
    fontSize: 14,
  },
});
