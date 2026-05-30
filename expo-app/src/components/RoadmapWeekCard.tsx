import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  BuiltWeek,
  ComputedWeek,
  formatDateUk,
  formatWeightKg,
  monthNumber,
  phaseSelectColors,
  PHASE_FAT,
  PHASE_GAIN,
  type MacroSnapshot,
  RoadmapPhase,
} from "../lib/coachingRoadmap";
import { MACRO_COLORS, MACRO_ON_COLOR, type MacroColorKey } from "../lib/macroColors";
import { Card } from "./Card";
import { MutedText } from "./MutedText";
import { useColors } from "../theme/ThemeContext";
import { useUnits } from "../theme/UnitsContext";

interface RoadmapWeekCardProps {
  week: BuiltWeek;
  computed: ComputedWeek;
  onPhaseChange: (weekStart: string, phase: RoadmapPhase) => void;
  onTrainingDaysChange: (weekStart: string, days: number) => void;
  onRestDaysChange: (weekStart: string, days: number) => void;
  onNotesChange: (weekStart: string, notes: string) => void;
}

function trendColor(trendClass: ComputedWeek["trendClass"], colors: ReturnType<typeof useColors>) {
  if (trendClass === "roadmap-good") return "#22c55e";
  if (trendClass === "roadmap-bad") return colors.error;
  return colors.muted;
}

function roundMacro(n: number): number {
  return Math.round(n);
}

/** Keeps training/rest macro columns the same height when pending or filled. */
const MACRO_BLOCK_MIN_HEIGHT = 74;

function DaysPerWeekControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (days: number) => void;
}) {
  const colors = useColors();
  const [draft, setDraft] = useState<string | null>(null);

  useEffect(() => {
    setDraft(null);
  }, [value]);

  const displayValue = draft !== null ? draft : String(value);

  const commitDays = (raw: string) => {
    if (raw === "") return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    onChange(Math.min(7, Math.max(0, Math.round(n))));
    setDraft(null);
  };

  return (
    <View style={styles.daysControl}>
      <TextInput
        value={displayValue}
        onChangeText={(v) => {
          const cleaned = v.replace(/[^0-9]/g, "").slice(0, 1);
          setDraft(cleaned);
          if (cleaned.length === 1) {
            commitDays(cleaned);
          }
        }}
        onBlur={() => {
          if (draft === null) return;
          if (draft === "") {
            setDraft(null);
            return;
          }
          commitDays(draft);
        }}
        keyboardType={Platform.OS === "web" ? "numeric" : "number-pad"}
        inputMode="numeric"
        maxLength={1}
        selectTextOnFocus
        style={[
          styles.daysInput,
          {
            color: colors.text,
            backgroundColor: colors.inputBg,
            borderColor: colors.border,
          },
        ]}
      />
      <Text style={[styles.daysSuffix, { color: colors.muted }]}>d/wk</Text>
    </View>
  );
}

function MacroStrip({
  macros,
  empty,
  emptyText,
}: {
  macros: MacroSnapshot | null;
  empty: boolean;
  emptyText: string;
}) {
  const colors = useColors();

  if (empty || !macros) {
    return (
      <View style={[styles.macroBlock, styles.macroBlockEmpty]}>
        <Text style={[styles.macroEmpty, { color: colors.muted }]} numberOfLines={1}>
          {emptyText}
        </Text>
      </View>
    );
  }

  const grams: { key: MacroColorKey; label: string; value: string }[] = [
    { key: "carbs", label: "C", value: String(roundMacro(macros.carbs)) },
    { key: "protein", label: "P", value: String(roundMacro(macros.protein)) },
    { key: "fat", label: "F", value: String(roundMacro(macros.fat)) },
  ];

  return (
    <View style={styles.macroBlock}>
      <View style={styles.macroGramRow}>
        {grams.map((item) => (
          <View
            key={item.key}
            style={[
              styles.macroChip,
              {
                borderLeftColor: MACRO_COLORS[item.key],
                backgroundColor: colors.panel2,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.macroChipLabel, { color: colors.muted }]}>{item.label}</Text>
            <Text style={[styles.macroChipValue, { color: colors.text }]}>{item.value}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.calorieBar, { backgroundColor: MACRO_COLORS.calories }]}>
        <Text style={[styles.calorieLabel, { color: MACRO_ON_COLOR }]}>Cal</Text>
        <Text style={[styles.calorieValue, { color: MACRO_ON_COLOR }]}>
          {Math.round(macros.calories)}
        </Text>
      </View>
    </View>
  );
}

function PhaseToggle({
  phase,
  onChange,
}: {
  phase: RoadmapPhase;
  onChange: (phase: RoadmapPhase) => void;
}) {
  const colors = useColors();
  const fatColors = phaseSelectColors(PHASE_FAT);
  const gainColors = phaseSelectColors(PHASE_GAIN);

  return (
    <View style={styles.phaseRow}>
      <Pressable
        onPress={() => onChange(PHASE_FAT)}
        accessibilityRole="button"
        accessibilityState={{ selected: phase === PHASE_FAT }}
        style={({ pressed }) => [
          styles.phaseBtn,
          phase === PHASE_FAT
            ? {
                backgroundColor: fatColors.backgroundColor,
                borderColor: fatColors.backgroundColor,
              }
            : { backgroundColor: colors.inputBg, borderColor: colors.border },
          pressed && { opacity: 0.9 },
        ]}
      >
        <Text
          style={[
            styles.phaseBtnText,
            { color: phase === PHASE_FAT ? fatColors.color : colors.muted },
          ]}
        >
          FAT LOSS
        </Text>
      </Pressable>
      <Pressable
        onPress={() => onChange(PHASE_GAIN)}
        accessibilityRole="button"
        accessibilityState={{ selected: phase === PHASE_GAIN }}
        style={({ pressed }) => [
          styles.phaseBtn,
          phase === PHASE_GAIN
            ? {
                backgroundColor: gainColors.backgroundColor,
                borderColor: gainColors.backgroundColor,
              }
            : { backgroundColor: colors.inputBg, borderColor: colors.border },
          pressed && { opacity: 0.9 },
        ]}
      >
        <Text
          style={[
            styles.phaseBtnText,
            { color: phase === PHASE_GAIN ? gainColors.color : colors.muted },
          ]}
        >
          MUSCLE GAIN
        </Text>
      </Pressable>
    </View>
  );
}

export function RoadmapWeekCard({
  week,
  computed,
  onPhaseChange,
  onTrainingDaysChange,
  onRestDaysChange,
  onNotesChange,
}: RoadmapWeekCardProps) {
  const colors = useColors();
  const { bodyweightUnit } = useUnits();
  const trend = trendColor(computed.trendClass, colors);

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View>
          <Text style={[styles.weekTitle, { color: colors.text }]}>
            Week {week.weekNumber} · {formatDateUk(week.weekStart)}
          </Text>
        </View>
        <View style={[styles.pill, { backgroundColor: colors.pillBg, borderColor: colors.border }]}>
          <Text style={[styles.pillText, { color: colors.muted }]}>
            Month {monthNumber(week.weekNumber)}
          </Text>
        </View>
      </View>

      <View style={styles.pickerWrap}>
        <Text style={[styles.label, { color: colors.muted }]}>Phase</Text>
        <PhaseToggle
          phase={week.phase}
          onChange={(p) => onPhaseChange(week.weekStart, p)}
        />
      </View>

      <View style={styles.metrics}>
        <Metric label="BW (avg)" value={formatWeightKg(computed.avgWeight, bodyweightUnit)} color={trend} />
        <Metric label="Change" value={computed.changeText} color={trend} />
        <Metric
          label="Weekly cals"
          value={computed.weeklyCals != null ? String(computed.weeklyCals) : "—"}
        />
        <Metric label="Daily steps" value={computed.stepsLabel} />
        <Metric label="Cardio target" value={computed.cardioLabel} />
      </View>

      <View style={[styles.nutritionBlock, { borderColor: colors.border }]}>
        <View style={styles.nutritionRow}>
          <View style={styles.nutritionCol}>
            <View style={styles.nutritionHead}>
              <Text style={[styles.nutritionType, { color: colors.text }]}>Training</Text>
              <DaysPerWeekControl
                value={week.trainingDays}
                onChange={(days) => onTrainingDaysChange(week.weekStart, days)}
              />
            </View>
            <MacroStrip
              macros={computed.trainingMacros}
              empty={!computed.trainingMacros}
              emptyText="Pending"
            />
          </View>

          <View style={[styles.nutritionDivider, { backgroundColor: colors.border }]} />

          <View style={styles.nutritionCol}>
            <View style={styles.nutritionHead}>
              <Text style={[styles.nutritionType, { color: colors.text }]}>Rest</Text>
              <DaysPerWeekControl
                value={computed.restDays}
                onChange={(days) => onRestDaysChange(week.weekStart, days)}
              />
            </View>
            <MacroStrip
              macros={computed.restMacros}
              empty={computed.restEmpty}
              emptyText="Not set"
            />
          </View>
        </View>
      </View>

      <View style={styles.notesWrap}>
        <Text style={[styles.label, { color: colors.muted }]}>Notes</Text>
        <TextInput
          value={week.notes}
          onChangeText={(v) => onNotesChange(week.weekStart, v)}
          placeholder="Notes"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={500}
          style={[
            styles.notes,
            {
              backgroundColor: colors.inputBg,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />
        {computed.mealCaptured ? (
          <MutedText style={{ marginTop: 4, fontSize: 12 }}>
            Meals updated {computed.mealCaptured}
          </MutedText>
        ) : null}
      </View>
    </Card>
  );
}

function Metric({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: color ?? colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  head: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  weekTitle: { fontSize: 16, fontWeight: "700" },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: { fontSize: 12, fontWeight: "600" },
  pickerWrap: { gap: 6 },
  label: { fontSize: 12, fontWeight: "600" },
  phaseRow: {
    flexDirection: "row",
    gap: 8,
  },
  phaseBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  phaseBtnText: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: { minWidth: "28%", gap: 2 },
  metricLabel: { fontSize: 11, fontWeight: "600", textTransform: "uppercase" },
  metricValue: { fontSize: 15, fontWeight: "600" },
  nutritionBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  nutritionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  nutritionCol: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  nutritionDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
    marginVertical: 2,
  },
  nutritionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    minHeight: 36,
  },
  nutritionType: { fontSize: 13, fontWeight: "700", flexShrink: 1 },
  daysControl: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 },
  daysInput: {
    width: 36,
    minHeight: 32,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  daysSuffix: { fontSize: 11, fontWeight: "600" },
  macroBlock: { gap: 5, minHeight: MACRO_BLOCK_MIN_HEIGHT },
  macroBlockEmpty: {
    minHeight: MACRO_BLOCK_MIN_HEIGHT,
    justifyContent: "center",
  },
  macroGramRow: {
    flexDirection: "row",
    gap: 4,
  },
  macroChip: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingVertical: 5,
    paddingHorizontal: 4,
    alignItems: "center",
    gap: 2,
  },
  macroChipLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  macroChipValue: { fontSize: 13, fontWeight: "700" },
  calorieBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  calorieLabel: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  calorieValue: {
    fontSize: 17,
    fontWeight: "800",
  },
  macroEmpty: { fontSize: 11, fontWeight: "500" },
  notesWrap: { gap: 4 },
  notes: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 64,
    textAlignVertical: "top",
  },
});
