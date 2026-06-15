import React, { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { GhostButton } from "../src/components/GhostButton";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { useAuth } from "../src/theme/AuthContext";
import { useColors } from "../src/theme/ThemeContext";

interface ChallengeItem {
  id: number;
  title: string;
  description: string | null;
  goalType: string;
  goalTarget: number;
  startDate: string;
  endDate: string;
  enrolled: boolean;
  progress: number;
  completed: boolean;
}

function formatDateRange(start: string, end: string): string {
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return `${start} – ${end}`;
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${fmt(s)} – ${fmt(e)}`;
}

export default function ChallengesScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const [coachName, setCoachName] = useState("Your coach");
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<{ coachName: string; challenges: ChallengeItem[] }>(
        "/challenges.php"
      );
      setCoachName(data.coachName);
      setChallenges(data.challenges || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load challenges.");
      setChallenges([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const join = async (challengeId: number) => {
    setJoiningId(challengeId);
    setError("");
    try {
      const data = await apiFetch<{ challenges: ChallengeItem[] }>("/challenges.php", {
        method: "POST",
        body: { challengeId },
      });
      setChallenges(data.challenges || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join challenge.");
    } finally {
      setJoiningId(null);
    }
  };

  const leave = async (challengeId: number) => {
    setJoiningId(challengeId);
    setError("");
    try {
      const data = await apiFetch<{ challenges: ChallengeItem[] }>("/challenges.php", {
        method: "DELETE",
        body: { challengeId },
      });
      setChallenges(data.challenges || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not leave challenge.");
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <Screen>
      <AppHeader title="Challenges" subtitle={`Active challenges from ${coachName}`} back />

      {!user?.coaching?.isCoached ? (
        <Card>
          <MutedText>
            Link to a coach from Profile → Coaching to join challenges.
          </MutedText>
        </Card>
      ) : loading ? (
        <Card>
          <MutedText>Loading challenges…</MutedText>
        </Card>
      ) : (
        <>
          {error ? (
            <Card>
              <MutedText error>{error}</MutedText>
              <PrimaryButton title="Try again" onPress={() => void load()} style={{ marginTop: 12 }} />
            </Card>
          ) : null}
          {challenges.length === 0 ? (
            <Card>
              <MutedText>No active challenges right now. Check back soon.</MutedText>
            </Card>
          ) : (
            challenges.map((challenge) => {
              const pct = Math.min(
                100,
                Math.round((challenge.progress / Math.max(challenge.goalTarget, 1)) * 100)
              );
              return (
                <Card key={challenge.id}>
                  <SectionTitle style={{ marginBottom: 4 }}>{challenge.title}</SectionTitle>
                  <MutedText>{formatDateRange(challenge.startDate, challenge.endDate)}</MutedText>
                  {challenge.description ? (
                    <MutedText style={{ marginTop: 6 }}>{challenge.description}</MutedText>
                  ) : null}
                  <MutedText style={{ marginTop: 8 }}>
                    Goal: {challenge.goalTarget} daily check-ins during the challenge
                  </MutedText>

                  {challenge.enrolled ? (
                    <View style={styles.progressBlock}>
                      <View style={styles.progressLabels}>
                        <Text style={{ color: colors.text, fontWeight: "600" }}>
                          {challenge.progress} / {challenge.goalTarget} check-ins
                        </Text>
                        {challenge.completed ? (
                          <Text style={{ color: colors.accent, fontWeight: "700" }}>Complete</Text>
                        ) : null}
                      </View>
                      <View style={[styles.track, { backgroundColor: colors.panel2 }]}>
                        <View
                          style={[
                            styles.fill,
                            {
                              width: `${pct}%`,
                              backgroundColor: challenge.completed ? colors.accent : colors.navAccent,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ) : (
                    <PrimaryButton
                      title={joiningId === challenge.id ? "Joining…" : "Join challenge"}
                      onPress={() => void join(challenge.id)}
                      disabled={joiningId != null}
                      style={{ marginTop: 12 }}
                    />
                  )}
                  {challenge.enrolled && !challenge.completed ? (
                    <GhostButton
                      title={joiningId === challenge.id ? "Leaving…" : "Leave challenge"}
                      onPress={() => void leave(challenge.id)}
                      disabled={joiningId != null}
                      style={{ marginTop: 8 }}
                    />
                  ) : null}
                </Card>
              );
            })
          )}
          <GhostButton title="Refresh" onPress={() => void load()} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  progressBlock: { marginTop: 12, gap: 6 },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 999,
  },
});
