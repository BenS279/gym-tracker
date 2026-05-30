import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../src/api/client";
import {
  enabledFields,
  loadConfig,
  applyBodyweightFieldLabels,
  type DailyLogEntry,
  type FormField,
} from "../src/lib/dailyFormConfig";
import { addDays, formatWeekRange, getWeekDates, mondayOfWeek } from "../src/lib/date";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { Screen } from "../src/components/Screen";
import { WeeklyHabitsGrid } from "../src/components/WeeklyHabitsGrid";
import { useUnits } from "../src/theme/UnitsContext";
import { useColors } from "../src/theme/ThemeContext";

export default function WeeklyHabitsScreen() {
  const colors = useColors();
  const { bodyweightUnit } = useUnits();
  const [fields, setFields] = useState<FormField[]>([]);
  const [entriesByDate, setEntriesByDate] = useState<Record<string, DailyLogEntry>>({});
  const [weekStart, setWeekStart] = useState(() => mondayOfWeek(new Date()));
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [formData, logData] = await Promise.all([
        applyBodyweightFieldLabels(await loadConfig(), bodyweightUnit),
        apiFetch<{ entries: DailyLogEntry[] }>("/daily-log.php"),
      ]);
      setFields(formData);
      const map: Record<string, DailyLogEntry> = {};
      (logData.entries || []).forEach((e) => {
        if (e?.date) map[String(e.date).slice(0, 10)] = e;
      });
      setEntriesByDate(map);
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load your log.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, [bodyweightUnit]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const dates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const entries = useMemo(
    () => dates.map((d) => entriesByDate[d] || null),
    [dates, entriesByDate]
  );
  const activeFields = useMemo(() => enabledFields(fields), [fields]);
  const { width } = useWindowDimensions();
  const compact = width < 720;

  return (
    <Screen scroll contentStyle={compact ? styles.compactScreen : undefined}>
      <AppHeader subtitle="Weekly Habits" back />

      <Card style={compact ? styles.compactCard : undefined}>
        <View style={[styles.headerRow, compact && styles.headerRowCompact]}>
          <Text
            style={[
              styles.rangeLabel,
              compact && styles.rangeLabelCompact,
              { color: colors.text },
            ]}
          >
            {formatWeekRange(weekStart)}
          </Text>
          <View style={styles.nav}>
            <Pressable
              onPress={() => setWeekStart((s) => addDays(s, -7))}
              style={[
                styles.navBtn,
                compact && styles.navBtnCompact,
                { borderColor: colors.border },
              ]}
              accessibilityLabel="Previous week"
            >
              <Ionicons name="chevron-back" size={compact ? 18 : 20} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={() => setWeekStart((s) => addDays(s, 7))}
              style={[
                styles.navBtn,
                compact && styles.navBtnCompact,
                { borderColor: colors.border },
              ]}
              accessibilityLabel="Next week"
            >
              <Ionicons name="chevron-forward" size={compact ? 18 : 20} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {hint ? <MutedText error={hintError} style={styles.hint}>{hint}</MutedText> : null}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : !hintError && activeFields.length > 0 ? (
          <WeeklyHabitsGrid fields={activeFields} entries={entries} bodyweightUnit={bodyweightUnit} />
        ) : !hintError ? (
          <MutedText>No fields enabled. Turn fields on in Settings.</MutedText>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  compactScreen: {
    gap: 10,
    paddingTop: 8,
    paddingBottom: 8,
  },
  compactCard: {
    padding: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  headerRowCompact: {
    marginBottom: 12,
  },
  rangeLabel: {
    fontSize: 18,
    fontWeight: "700",
    flex: 1,
  },
  rangeLabelCompact: {
    fontSize: 16,
  },
  nav: { flexDirection: "row", gap: 8 },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  navBtnCompact: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  hint: { marginBottom: 10 },
  loading: {
    paddingVertical: 24,
    alignItems: "center",
  },
});
