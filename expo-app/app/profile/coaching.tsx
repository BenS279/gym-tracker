import React, { useCallback, useState } from "react";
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

export default function CoachingScreen() {
  const { colors } = useTheme();
  const { user, refreshUser } = useAuth();
  const [coachCode, setCoachCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [hint, setHint] = useState("");
  const [error, setError] = useState(false);

  const isCoached = Boolean(user?.coaching?.isCoached);
  const accessBlocked = Boolean(user?.coaching?.accessBlocked);

  const connect = useCallback(async () => {
    setSubmitting(true);
    setHint("");
    setError(false);
    try {
      await apiFetch<{ ok: boolean }>("/auth/connect-coach", {
        method: "POST",
        body: { coachCode: coachCode.trim() },
      });
      await refreshUser();
      setCoachCode("");
      setHint("You are now linked to your coach.");
    } catch (err) {
      setError(true);
      setHint(err instanceof Error ? err.message : "Could not connect to coach.");
    } finally {
      setSubmitting(false);
    }
  }, [coachCode, refreshUser]);

  return (
    <Screen centered>
      <AppHeader
        title="Coaching"
        subtitle="Connect to your coach or view your coaching status."
        back
        showSettings={false}
        showNotifications={false}
      />

      {accessBlocked ? (
        <Card>
          <SectionTitle>Access paused</SectionTitle>
          <MutedText error>
            {user?.coaching?.accessBlockedReason ??
              `${user?.coaching?.coachDisplayName?.trim() || "Your coach"}'s coaching account is inactive. Please contact ${user?.coaching?.coachDisplayName?.trim() || "your coach"} — their portal subscription needs to be renewed before you can use the app again.`}
          </MutedText>
        </Card>
      ) : null}

      {isCoached ? (
        <Card>
          <SectionTitle>Your coach</SectionTitle>
          <Text style={[styles.coachName, { color: colors.text }]}>
            {user?.coaching?.coachDisplayName?.trim() || "Your coach"}
          </Text>
          <MutedText>
            {user?.coaching?.coachManagesPlans
              ? "Your coach manages your workout and nutrition plans in the coach portal."
              : "You can follow your coach's plans in the app."}
          </MutedText>
        </Card>
      ) : (
        <Card>
          <SectionTitle>Connect to a coach</SectionTitle>
          <MutedText style={styles.intro}>
            Enter the coach code your trainer gave you. You can also add this at signup.
          </MutedText>
          <Text style={[styles.label, { color: colors.muted }]}>Coach code</Text>
          <TextInput
            value={coachCode}
            onChangeText={setCoachCode}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="e.g. SMITH-A7K2"
            placeholderTextColor={colors.muted}
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
            ]}
          />
          <PrimaryButton
            title={submitting ? "Connecting…" : "Connect coach"}
            onPress={connect}
            disabled={submitting || !coachCode.trim()}
            style={{ marginTop: 12 }}
          />
          {hint ? (
            <MutedText error={error} style={{ marginTop: 10 }}>
              {hint}
            </MutedText>
          ) : null}
        </Card>
      )}

      {!isCoached ? (
        <Card>
          <MutedText>
            Solo members without a coach can edit their own workout and meal plans in the app.
          </MutedText>
        </Card>
      ) : null}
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
  coachName: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 6,
  },
});
