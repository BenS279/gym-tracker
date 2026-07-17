import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { Screen } from "../../src/components/Screen";
import { weightLabel } from "../../src/lib/workout";
import {
  clearWorkoutFinishSummary,
  formatDurationDelta,
  formatVolumeDelta,
  formatWorkoutDuration,
  readWorkoutFinishSummary,
  type WorkoutFinishSummary,
} from "../../src/lib/workoutFinishSummary";
import { useColors } from "../../src/theme/ThemeContext";

function CelebrationBurst({ active }: { active: boolean }) {
  const scale = useRef(new Animated.Value(0.4)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) return;
    scale.setValue(0.4);
    opacity.setValue(0);
    Animated.parallel([
      Animated.timing(scale, {
        toValue: 1,
        duration: 650,
        easing: Easing.out(Easing.back(1.4)),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, [active, opacity, scale]);

  return (
    <Animated.View style={[styles.burst, { opacity, transform: [{ scale }] }]}>
      <Text style={styles.burstEmoji}>🏆</Text>
    </Animated.View>
  );
}

function StatTile({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint?: string | null;
  accent?: string;
}) {
  const colors = useColors();
  return (
    <View style={[styles.statTile, { borderColor: colors.border, backgroundColor: colors.panel }]}>
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.statValue, { color: accent ?? colors.text }]}>{value}</Text>
      {hint ? <MutedText style={styles.statHint}>{hint}</MutedText> : null}
    </View>
  );
}

export default function WorkoutSummaryScreen() {
  const colors = useColors();
  const { sessionId: sessionIdParam } = useLocalSearchParams<{ sessionId: string }>();
  const sessionId = Number(sessionIdParam);
  const [summary, setSummary] = useState<WorkoutFinishSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const slide = useRef(new Animated.Value(24)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!Number.isFinite(sessionId) || sessionId <= 0) {
        setLoading(false);
        return;
      }
      const data = await readWorkoutFinishSummary(sessionId);
      if (!cancelled) {
        setSummary(data);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  useEffect(() => {
    if (!summary) return;
    slide.setValue(24);
    fade.setValue(0);
    Animated.parallel([
      Animated.timing(slide, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fade, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();
  }, [summary, fade, slide]);

  const volumeHint = useMemo(
    () => (summary ? formatVolumeDelta(summary.volume, summary.previousVolume) : null),
    [summary]
  );
  const durationHint = useMemo(
    () =>
      summary
        ? formatDurationDelta(summary.elapsedSeconds, summary.previousElapsedSeconds)
        : null,
    [summary]
  );

  const finish = async () => {
    if (Number.isFinite(sessionId) && sessionId > 0) {
      await clearWorkoutFinishSummary(sessionId);
    }
    router.replace("/workout-programs");
  };

  if (loading) {
    return (
      <Screen centered>
        <MutedText>Loading your workout summary…</MutedText>
      </Screen>
    );
  }

  if (!summary) {
    return (
      <Screen centered>
        <MutedText>Workout summary not found.</MutedText>
        <PrimaryButton title="Back to programs" onPress={() => router.replace("/workout-programs")} />
      </Screen>
    );
  }

  const unit = weightLabel(summary.weightUnit);

  return (
    <Screen scroll>
      <AppHeader title="Workout complete!" subtitle={`${summary.programName} · ${summary.dayName}`} />

      <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }] }}>
        <Card style={[styles.heroCard, { borderColor: colors.accent }]}>
          <CelebrationBurst active />
          <Text style={[styles.heroTitle, { color: colors.text }]}>Great work!</Text>
          <MutedText style={styles.heroCopy}>
            {summary.prCount > 0
              ? `You hit ${summary.prCount} personal best${summary.prCount === 1 ? "" : "s"} today.`
              : "Another session in the books — consistency builds results."}
          </MutedText>
        </Card>

        <View style={styles.statGrid}>
          <StatTile
            label="Total volume"
            value={`${summary.volume.toLocaleString()} ${unit}`}
            hint={volumeHint}
            accent={colors.accent}
          />
          <StatTile
            label="Duration"
            value={formatWorkoutDuration(summary.elapsedSeconds)}
            hint={durationHint}
          />
          <StatTile
            label="Personal bests"
            value={String(summary.prCount)}
            accent={summary.prCount > 0 ? "#16a34a" : colors.text}
          />
        </View>

        {summary.prs.length > 0 ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>New personal bests</Text>
            {summary.prs.map((pr, idx) => (
              <View
                key={`${pr.exerciseName}-${pr.setNumber}-${idx}`}
                style={[styles.prRow, idx > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}
              >
                <View style={[styles.prIcon, { backgroundColor: `${colors.accent}18` }]}>
                  <Ionicons name="trophy" size={16} color={colors.accent} />
                </View>
                <View style={styles.prCopy}>
                  <Text style={[styles.prTitle, { color: colors.text }]}>
                    {pr.exerciseName} · Set {pr.setNumber}
                  </Text>
                  <MutedText>
                    {pr.weight} {unit} × {pr.reps} reps
                    {pr.previousWeight != null
                      ? ` (was ${pr.previousWeight} × ${pr.previousReps ?? "—"})`
                      : " (first time logged)"}
                  </MutedText>
                </View>
              </View>
            ))}
          </Card>
        ) : null}

        <PrimaryButton title="Done" onPress={() => void finish()} style={{ marginTop: 8 }} />
        <Pressable onPress={() => router.push("/(tabs)/progress")} style={styles.secondaryLink}>
          <Text style={[styles.secondaryLinkText, { color: colors.accent }]}>View progress</Text>
        </Pressable>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    alignItems: "center",
    paddingVertical: 28,
    gap: 8,
    borderWidth: 2,
  },
  burst: {
    marginBottom: 4,
  },
  burstEmoji: {
    fontSize: 56,
    lineHeight: 60,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroCopy: {
    textAlign: "center",
    paddingHorizontal: 12,
  },
  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginVertical: 12,
  },
  statTile: {
    flexGrow: 1,
    flexBasis: "30%",
    minWidth: 100,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
  },
  statHint: {
    fontSize: 11,
    lineHeight: 15,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 10,
  },
  prRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 10,
  },
  prIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  prCopy: {
    flex: 1,
    gap: 2,
  },
  prTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  secondaryLink: {
    alignItems: "center",
    paddingVertical: 16,
  },
  secondaryLinkText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
