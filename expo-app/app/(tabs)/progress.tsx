import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { NavButton } from "../../src/components/NavButton";
import { ProfileProgressChart } from "../../src/components/profile/ProfileProgressChart";
import { Screen } from "../../src/components/Screen";
import { SectionTitle } from "../../src/components/SectionTitle";
import { onAuthSessionChanged } from "../../src/lib/authEvents";
import {
  buildProfileStats,
  formatWorkoutDuration,
  formatWorkoutWhen,
  type ProfileStats,
} from "../../src/lib/profileStats";
import { useAuth } from "../../src/theme/AuthContext";
import { useUnits } from "../../src/theme/UnitsContext";
import { useTheme } from "../../src/theme/ThemeContext";

export default function ProgressScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { bodyweightUnit } = useUnits();
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const hasLoadedRef = useRef(false);

  const loadProgress = useCallback(async (silent = false) => {
    if (!user) {
      setStats(null);
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    setError(false);
    try {
      const next = await buildProfileStats();
      setStats(next);
      hasLoadedRef.current = true;
    } catch {
      setError(true);
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadProgress(hasLoadedRef.current);
    }, [loadProgress])
  );

  useEffect(() => {
    hasLoadedRef.current = false;
    return onAuthSessionChanged(() => {
      hasLoadedRef.current = false;
      loadProgress();
    });
  }, [loadProgress]);

  return (
    <Screen centered>
      <AppHeader
        title="Progress"
        subtitle="Charts and workout history from your logs."
        back
      />

      {loading && !stats ? (
        <Card>
          <ActivityIndicator color={colors.accent} />
          <MutedText style={{ marginTop: 10, textAlign: "center" }}>
            Loading your progress…
          </MutedText>
        </Card>
      ) : error ? (
        <Card>
          <MutedText error>
            Could not load progress data. Make sure the API server is running, then try again.
          </MutedText>
          <NavButton title="Retry" onPress={() => loadProgress()} style={{ marginTop: 12 }} />
        </Card>
      ) : stats ? (
        <>
          <Card>
            <SectionTitle>Progress overview</SectionTitle>
            <MutedText style={styles.cardIntro}>
              Last 8 weeks from your daily check-ins and workout logs.
            </MutedText>
            <ProfileProgressChart progress={stats.progress} bodyweightUnit={bodyweightUnit} />
          </Card>

          <Card>
            <SectionTitle>Check-in photos</SectionTitle>
            <MutedText style={styles.cardIntro}>
              Weekly progress photos from your check-ins. Compare any two weeks side by side.
            </MutedText>
            <NavButton title="View check-in photos" href="/check-in-photos" />
          </Card>

          <Card>
            <SectionTitle>Recent workouts</SectionTitle>
            <MutedText style={styles.cardIntro}>
              {stats.totalWorkoutMinutes > 0
                ? `${stats.totalWorkoutMinutes} total minutes logged across ${stats.workoutsCompleted} sessions.`
                : "Complete a workout to see your history here."}
            </MutedText>
            {stats.recentWorkouts.length ? (
              stats.recentWorkouts.map((workout) => (
                <Pressable
                  key={workout.id}
                  onPress={() =>
                    router.push({
                      pathname: "/workout-programs/log",
                      params: { sessionId: String(workout.id) },
                    } as Href)
                  }
                  style={({ pressed }) => [
                    styles.workoutRow,
                    { borderBottomColor: colors.border, opacity: pressed ? 0.75 : 1 },
                  ]}
                >
                  <View style={[styles.workoutIcon, { backgroundColor: `${colors.accent}18` }]}>
                    <Ionicons name="fitness-outline" size={18} color={colors.accent} />
                  </View>
                  <View style={styles.workoutCopy}>
                    <Text style={[styles.workoutTitle, { color: colors.text }]}>
                      {workout.dayName}
                    </Text>
                    <MutedText>
                      {workout.programName} · {formatWorkoutWhen(workout.completedAt)} ·{" "}
                      {formatWorkoutDuration(workout.elapsedSeconds)}
                    </MutedText>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>
              ))
            ) : (
              <MutedText>No completed workouts yet.</MutedText>
            )}
            <NavButton
              title="Open workout programs"
              href="/workout-programs"
              style={{ marginTop: 12 }}
            />
          </Card>

          {!stats.checkedInToday ? (
            <Pressable
              onPress={() => router.push("/check-in")}
              style={[styles.checkInBanner, { backgroundColor: colors.buttonBg }]}
            >
              <Ionicons name="checkbox-outline" size={20} color={colors.buttonText} />
              <Text style={[styles.checkInText, { color: colors.buttonText }]}>
                Check in today to keep your streak going
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.buttonText} />
            </Pressable>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardIntro: {
    marginBottom: 4,
  },
  workoutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  workoutIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  workoutCopy: {
    flex: 1,
    gap: 2,
  },
  workoutTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  checkInBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  checkInText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
  },
});
