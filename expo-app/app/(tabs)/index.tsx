import React, { useCallback, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../../src/api/client";
import { computeStreak } from "../../src/lib/homeStreak";
import type { DailyLogEntry } from "../../src/lib/homeStreak";
import { onAuthSessionChanged } from "../../src/lib/authEvents";
import { onStreakShouldRefresh } from "../../src/lib/streakEvents";
import { AppHeader } from "../../src/components/AppHeader";
import { NavCard } from "../../src/components/NavCard";
import { Screen } from "../../src/components/Screen";
import { StreakCard } from "../../src/components/StreakCard";
import { useAuth } from "../../src/theme/AuthContext";
import { useColors } from "../../src/theme/ThemeContext";

export default function HomeScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const [streak, setStreak] = useState(0);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const hasLoadedRef = useRef(false);

  const loadStreak = useCallback(async (options?: { silent?: boolean }) => {
    if (!user) {
      setStreak(0);
      setCheckedInToday(false);
      setLoading(false);
      return;
    }
    const silent = options?.silent === true && hasLoadedRef.current;
    if (!silent) {
      setLoading(true);
    }
    setLoadError(false);
    try {
      const data = await apiFetch<{ entries: DailyLogEntry[] }>("/daily-log.php");
      const result = await computeStreak(data.entries || []);
      setStreak(result.streak);
      setCheckedInToday(result.checkedInToday);
      hasLoadedRef.current = true;
    } catch {
      setStreak(0);
      setCheckedInToday(false);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadStreak({ silent: hasLoadedRef.current });
    }, [loadStreak])
  );

  useEffect(() => {
    return onStreakShouldRefresh(() => {
      loadStreak({ silent: true });
    });
  }, [loadStreak]);

  useEffect(() => {
    hasLoadedRef.current = false;
    return onAuthSessionChanged(() => {
      hasLoadedRef.current = false;
      loadStreak();
    });
  }, [loadStreak]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") {
      return;
    }
    const onPageShow = () => {
      loadStreak({ silent: hasLoadedRef.current });
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [loadStreak]);

  return (
    <Screen centered>
      <AppHeader
        subtitle="Stay consistent. See progress. Get stronger."
        dashboard
      />

      <StreakCard
        streak={streak}
        checkedInToday={checkedInToday}
        loading={loading}
        error={loadError}
      />

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Your routine</Text>
        <View style={styles.nav}>
          <NavCard
            href="/workout-programs"
            title="Workout Programs"
            description="Your default training program."
            icon="barbell-outline"
            iconColor="orange"
          />
          <NavCard
            href="/nutrition-plans"
            title="Nutrition Plans"
            description="Edit training and rest day meals."
            icon="nutrition-outline"
            iconColor="blue"
          />
          <NavCard
            href="/supplements"
            title="Supplements"
            description="Track what supports your goals."
            icon="medkit-outline"
            iconColor="teal"
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Weekly tracking</Text>
        <View style={styles.nav}>
          <NavCard
            href="/weekly-habits"
            title="Weekly Habits"
            description="Track habits that build results."
            icon="calendar-outline"
            iconColor="violet"
          />
          <NavCard
            href="/coaching-roadmap"
            title="Coaching Roadmap"
            description="Follow your plan. Stay on track."
            icon="flag-outline"
            iconColor="green"
          />
          <NavCard
            href="/cardio-steps"
            title="Cardio & Steps"
            description="Track activity beyond the gym."
            icon="heart-outline"
            iconColor="pink"
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.02,
    marginBottom: 0,
  },
  nav: { gap: 10 },
});
