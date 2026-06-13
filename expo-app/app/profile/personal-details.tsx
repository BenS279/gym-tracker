import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { Screen } from "../../src/components/Screen";
import { SectionTitle } from "../../src/components/SectionTitle";
import { apiFetch } from "../../src/api/client";
import type { MeResponse } from "../../src/lib/authTypes";
import { useAuth } from "../../src/theme/AuthContext";
import { useTheme } from "../../src/theme/ThemeContext";

export default function PersonalDetailsScreen() {
  const { colors } = useTheme();
  const { user, refreshUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName ?? "");
  }, [user?.displayName]);

  const save = useCallback(async () => {
    setSaving(true);
    setHint("");
    setError(false);
    try {
      await apiFetch<MeResponse>("/auth/me", {
        method: "PATCH",
        body: { displayName: displayName.trim() },
      });
      await refreshUser();
      setHint("Personal details saved.");
    } catch (err) {
      setError(true);
      setHint(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }, [displayName, refreshUser]);

  return (
    <Screen centered>
      <AppHeader
        title="Personal details"
        subtitle="How your name appears in the app."
        back
        showSettings={false}
        showNotifications={false}
      />

      <Card>
        <SectionTitle>Profile</SectionTitle>

        <Text style={[styles.label, { color: colors.muted }]}>Display name</Text>
        <TextInput
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="words"
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
        />

        <Text style={[styles.label, { color: colors.muted, marginTop: 14 }]}>Username</Text>
        <View style={[styles.readOnly, { borderColor: colors.border, backgroundColor: colors.pillBg }]}>
          <Text style={{ color: colors.text }}>{user?.username ?? "—"}</Text>
        </View>
        <MutedText style={styles.help}>Username is used to sign in and cannot be changed here.</MutedText>

        <PrimaryButton
          title={saving ? "Saving…" : "Save changes"}
          onPress={save}
          disabled={saving || !displayName.trim()}
          style={{ marginTop: 16 }}
        />
        {hint ? (
          <MutedText error={error} style={{ marginTop: 10 }}>
            {hint}
          </MutedText>
        ) : null}
      </Card>

      <Card>
        <SectionTitle>Coming later</SectionTitle>
        <MutedText>
          Profile photo, height, and bio will be added in a future update.
        </MutedText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  readOnly: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  help: {
    marginTop: 6,
    fontSize: 12,
  },
});
