import React, { useCallback, useEffect, useState } from "react";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { Screen } from "../../src/components/Screen";
import { SectionTitle } from "../../src/components/SectionTitle";
import { PASSWORD_HINT, validatePasswordClient } from "../../src/lib/passwordValidation";
import { apiFetch } from "../../src/api/client";
import type { MeResponse } from "../../src/lib/authTypes";
import { useAuth } from "../../src/theme/AuthContext";
import { useTheme } from "../../src/theme/ThemeContext";

export default function AccountSecurityScreen() {
  const { colors } = useTheme();
  const { user, refreshUser, logout } = useAuth();
  const [email, setEmail] = useState(user?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [emailHint, setEmailHint] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [passwordHint, setPasswordHint] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  useEffect(() => {
    setEmail(user?.email ?? "");
  }, [user?.email]);

  const saveEmail = useCallback(async () => {
    setSavingEmail(true);
    setEmailHint("");
    setEmailError(false);
    try {
      await apiFetch<MeResponse>("/auth/me", {
        method: "PATCH",
        body: { email: email.trim() },
      });
      await refreshUser();
      setEmailHint("Email updated.");
    } catch (err) {
      setEmailError(true);
      setEmailHint(err instanceof Error ? err.message : "Could not save email.");
    } finally {
      setSavingEmail(false);
    }
  }, [email, refreshUser]);

  const changePassword = useCallback(async () => {
    if (newPassword !== confirmPassword) {
      setPasswordError(true);
      setPasswordHint("Passwords do not match.");
      return;
    }
    const passwordValidationError = validatePasswordClient(newPassword);
    if (passwordValidationError) {
      setPasswordError(true);
      setPasswordHint(passwordValidationError);
      return;
    }
    setSavingPassword(true);
    setPasswordHint("");
    setPasswordError(false);
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: { currentPassword, newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordHint("Password updated. Sign in again with your new password.");
      await logout();
    } catch (err) {
      setPasswordError(true);
      setPasswordHint(err instanceof Error ? err.message : "Could not change password.");
    } finally {
      setSavingPassword(false);
    }
  }, [confirmPassword, currentPassword, logout, newPassword]);

  return (
    <Screen centered>
      <AppHeader
        title="Email & password"
        subtitle="Account security and sign-in details."
        back
        showSettings={false}
        showNotifications={false}
      />

      <Card>
        <SectionTitle>Email</SectionTitle>
        <MutedText style={styles.intro}>
          Used for password reset and account recovery.
        </MutedText>
        <Text style={[styles.label, { color: colors.muted }]}>Email address</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
        />
        <PrimaryButton
          title={savingEmail ? "Saving…" : "Save email"}
          onPress={saveEmail}
          disabled={savingEmail || !email.trim()}
          style={{ marginTop: 12 }}
        />
        {emailHint ? (
          <MutedText error={emailError} style={{ marginTop: 10 }}>
            {emailHint}
          </MutedText>
        ) : null}
      </Card>

      <Card>
        <SectionTitle>Password</SectionTitle>
        <Text style={[styles.label, { color: colors.muted }]}>Current password</Text>
        <TextInput
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
          autoCapitalize="none"
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
        />
        <Text style={[styles.label, { color: colors.muted, marginTop: 10 }]}>New password</Text>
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
        <Text style={[styles.label, { color: colors.muted, marginTop: 10 }]}>Confirm new password</Text>
        <TextInput
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          autoCapitalize="none"
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
        />
        <PrimaryButton
          title={savingPassword ? "Updating…" : "Change password"}
          onPress={changePassword}
          disabled={
            savingPassword ||
            !currentPassword ||
            validatePasswordClient(newPassword) !== null ||
            newPassword !== confirmPassword
          }
          style={{ marginTop: 12 }}
        />
        {passwordHint ? (
          <MutedText error={passwordError} style={{ marginTop: 10 }}>
            {passwordHint}
          </MutedText>
        ) : null}
        <Pressable style={{ marginTop: 14 }}>
          <Link href="/forgot-password">
            <Text style={{ color: colors.accent, fontWeight: "600", fontSize: 14 }}>
              Forgot password?
            </Text>
          </Link>
        </Pressable>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: 8 },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
});
