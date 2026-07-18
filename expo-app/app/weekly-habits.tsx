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
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import {
  enabledFields,
  formatAvg,
  loadConfig,
  applyBodyweightFieldLabels,
  type DailyLogEntry,
  type FormField,
} from "../src/lib/dailyFormConfig";
import { addDays, formatWeekRange, getWeekDates, mondayOfWeek } from "../src/lib/date";
import { hasDailyCheckInOnHome } from "../src/lib/clientAppConfig";
import { fetchCompletedSessions } from "../src/lib/workout";
import {
  buildDailyCaloriesHabitRow,
  buildSourcedWeeklyHabits,
  type SourcedHabitRow,
} from "../src/lib/weeklyHabitsSources";
import type { IngredientCatalogItem } from "../src/lib/mealMacros";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { WeeklyHabitsGrid } from "../src/components/WeeklyHabitsGrid";
import { useClientApp } from "../src/theme/ClientAppContext";
import { useUnits } from "../src/theme/UnitsContext";
import { useColors } from "../src/theme/ThemeContext";

export default function WeeklyHabitsScreen() {
  const colors = useColors();
  const { bodyweightUnit } = useUnits();
  const { config } = useClientApp();
  const useSourcedHabits = !hasDailyCheckInOnHome(config);
  const [fields, setFields] = useState<FormField[]>([]);
  const [entriesByDate, setEntriesByDate] = useState<Record<string, DailyLogEntry>>({});
  const [sourcedRows, setSourcedRows] = useState<SourcedHabitRow[]>([]);
  const [dailyCaloriesRow, setDailyCaloriesRow] = useState<SourcedHabitRow | null>(null);
  const [weekStart, setWeekStart] = useState(() => mondayOfWeek(new Date()));
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const weekDates = getWeekDates(weekStart);
      const logData = await apiFetch<{ entries: DailyLogEntry[] }>("/daily-log.php");
      const map: Record<string, DailyLogEntry> = {};
      (logData.entries || []).forEach((e) => {
        if (e?.date) map[String(e.date).slice(0, 10)] = e;
      });
      setEntriesByDate(map);

      const [nutritionData, catalogData] = await Promise.all([
        apiFetch<{ entries: Array<{ date?: string; meals?: unknown }> }>("/daily-nutrition-log.php"),
        apiFetch<{ ingredients: IngredientCatalogItem[] }>("/ingredients.php"),
      ]);
      const nutritionByDate: Record<string, { meals?: unknown }> = {};
      (nutritionData.entries || []).forEach((entry) => {
        if (entry?.date) nutritionByDate[String(entry.date).slice(0, 10)] = entry;
      });
      const catalog = catalogData.ingredients ?? [];
      const fetchJson = (path: string) => apiFetch<{ meals: unknown }>(path);

      const caloriesRow = await buildDailyCaloriesHabitRow({
        weekDates,
        entriesByDate: map,
        nutritionByDate,
        catalog,
        config,
        fetchJson,
      });
      setDailyCaloriesRow(caloriesRow);

      if (useSourcedHabits) {
        const sessions = await fetchCompletedSessions(100);
        const rows = await buildSourcedWeeklyHabits({
          weekDates,
          entriesByDate: map,
          nutritionByDate,
          catalog,
          sessions,
          bodyweightUnit,
          config,
          fetchJson,
        });
        setSourcedRows(rows);
        setFields([]);
      } else {
        const formData = await applyBodyweightFieldLabels(await loadConfig(), bodyweightUnit);
        setFields(formData);
        setSourcedRows([]);
      }

      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load your log.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, [bodyweightUnit, config, useSourcedHabits, weekStart]);

  useFocusEffect(
    useCallback(() => {
      void loadAll();
    }, [loadAll])
  );

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const dates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const entries = useMemo(
    () => dates.map((d) => entriesByDate[d] || null),
    [dates, entriesByDate]
  );
  const activeFields = useMemo(() => enabledFields(fields), [fields]);
  const averageRows = useMemo(() => {
    if (useSourcedHabits) {
      return sourcedRows.map((row) => ({
        key: row.key,
        label: row.label,
        value: row.average,
      }));
    }
    const rows: { key: string; label: string; value: string }[] = [];
    for (const field of activeFields) {
      const avg = formatAvg(field, entries, bodyweightUnit);
      if (avg) {
        rows.push({ key: field.key, label: field.label, value: avg });
      }
    }
    if (dailyCaloriesRow?.average) {
      rows.push({
        key: dailyCaloriesRow.key,
        label: dailyCaloriesRow.label,
        value: dailyCaloriesRow.average,
      });
    }
    return rows;
  }, [
    activeFields,
    bodyweightUnit,
    dailyCaloriesRow,
    entries,
    sourcedRows,
    useSourcedHabits,
  ]);
  const { width } = useWindowDimensions();
  const compact = width < 720;

  return (
    <Screen scroll contentStyle={compact ? styles.compactScreen : undefined}>
      <AppHeader subtitle="Weekly Habits" back />

      {useSourcedHabits ? (
        <Card style={compact ? styles.compactCard : undefined}>
          <MutedText>
            Daily check-in is not on your home screen, so this week is built from your workouts,
            cardio & steps, daily calorie tracker, weigh-ins, and water intake.
          </MutedText>
        </Card>
      ) : null}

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
        ) : useSourcedHabits ? (
          sourcedRows.length > 0 ? (
            <WeeklyHabitsGrid sourcedRows={sourcedRows} />
          ) : (
            <MutedText>
              No habit modules are enabled yet. Turn on workouts, cardio & steps, daily calorie
              tracker, weigh-ins, or water intake in your coach app.
            </MutedText>
          )
        ) : !hintError && (activeFields.length > 0 || dailyCaloriesRow) ? (
          <WeeklyHabitsGrid
            fields={activeFields}
            entries={entries}
            extraRows={dailyCaloriesRow ? [dailyCaloriesRow] : []}
            bodyweightUnit={bodyweightUnit}
          />
        ) : !hintError ? (
          <MutedText>No fields enabled. Turn fields on in Settings.</MutedText>
        ) : null}
      </Card>

      {!loading && averageRows.length > 0 ? (
        <Card style={compact ? styles.compactCard : undefined}>
          <SectionTitle style={{ marginBottom: 10 }}>Weekly averages</SectionTitle>
          <View style={styles.summaryList}>
            {averageRows.map((row, index) => (
              <View
                key={row.key}
                style={[
                  styles.summaryRow,
                  index < averageRows.length - 1 && { borderBottomColor: colors.border },
                  index < averageRows.length - 1 && styles.summaryRowBorder,
                ]}
              >
                <Text style={[styles.summaryLabel, { color: colors.muted }]}>{row.label}</Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  {row.value || "—"}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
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
  summaryList: {
    gap: 0,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 10,
  },
  summaryRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  summaryLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "right",
  },
});
