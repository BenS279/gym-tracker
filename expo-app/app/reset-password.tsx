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
import { PASSWORD_HINT, validatePasswordClient } from "../src/lib/passwordValidation";
import { apiFetch } from "../src/api/client";
import { useAuth } from "../src/theme/AuthContext";
import { useColors } from "../src/theme/ThemeContext";
import { radialPageBackground } from "../src/theme/legacyStyles";
import { MutedText } from "../src/components/MutedText";

export default function ResetPasswordScreen() {
  const colors = useColors();
  const { user, refreshUser } = useAuth();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    const passwordError = validatePasswordClient(newPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: { newPassword },
      });
      await refreshUser();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password.");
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
        <Text style={[styles.title, { color: colors.text }]}>Set a new password</Text>
        <MutedText style={styles.subtitle}>
          {user?.displayName ?? user?.username}, your administrator requires you to choose a new
          password before continuing.
        </MutedText>

        <View style={[styles.form, { backgroundColor: colors.panel, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.muted }]}>New password</Text>
          <TextInput
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize="none"
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
            ]}
          />

          <Text style={[styles.label, { color: colors.muted }]}>Confirm password</Text>
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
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
            disabled={submitting || newPassword.length < 6 || confirmPassword.length < 6}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.buttonBg,
                opacity:
                  submitting || newPassword.length < 6 || confirmPassword.length < 6
                    ? 0.6
                    : pressed
                      ? 0.9
                      : 1,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.buttonText} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.buttonText }]}>Save password</Text>
            )}
          </Pressable>
        </View>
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
  title: {
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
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
});
