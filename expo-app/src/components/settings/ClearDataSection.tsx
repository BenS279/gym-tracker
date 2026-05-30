import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../api/client";
import { confirmAction } from "../../lib/confirm";
import { Card } from "../Card";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SectionTitle } from "../SectionTitle";
import { useColors } from "../../theme/ThemeContext";

interface ClearDataSectionProps {
  onSaved: (message: string, title?: string) => void;
}

interface DataPreview {
  dailyCheckInCount: number;
  hasNutritionPlan: boolean;
  hasSupplements: boolean;
  workoutProgramCount: number;
  workoutSessionCount: number;
}

type ClearKey = "dailyCheckIns" | "nutritionPlans" | "workoutPlans";

const OPTIONS: {
  key: ClearKey;
  label: string;
  description: string;
  extraWhenDaily?: string;
}[] = [
  {
    key: "dailyCheckIns",
    label: "Daily check-ins",
    description: "All submitted daily log entries.",
    extraWhenDaily: "Also resets weekly habits and the coaching roadmap.",
  },
  {
    key: "nutritionPlans",
    label: "Nutrition plans",
    description:
      "Training and rest day meals, supplements, and meal macros saved on the coaching roadmap. Food database entries are kept.",
  },
  {
    key: "workoutPlans",
    label: "Workout plans",
    description: "Workout programs, session history, and active program selection. Exercise library is kept.",
  },
];

function CheckRow({
  checked,
  onPress,
  label,
  description,
  extra,
  disabled,
}: {
  checked: boolean;
  onPress: () => void;
  label: string;
  description: string;
  extra?: string;
  disabled?: boolean;
}) {
  const colors = useColors();

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.checkRow,
        {
          borderColor: colors.border,
          backgroundColor: colors.inputBg,
          opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
        },
      ]}
    >
      <Text style={[styles.checkBox, { color: colors.accent }]}>{checked ? "☑" : "☐"}</Text>
      <View style={styles.checkText}>
        <Text style={[styles.checkLabel, { color: colors.text }]}>{label}</Text>
        <MutedText style={styles.checkDesc}>{description}</MutedText>
        {extra ? <MutedText style={styles.checkExtra}>{extra}</MutedText> : null}
      </View>
    </Pressable>
  );
}

export function ClearDataSection({ onSaved }: ClearDataSectionProps) {
  const colors = useColors();
  const [selected, setSelected] = useState<Record<ClearKey, boolean>>({
    dailyCheckIns: false,
    nutritionPlans: false,
    workoutPlans: false,
  });
  const [preview, setPreview] = useState<DataPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ preview: DataPreview }>("/clear-data.php/preview");
      setPreview(data.preview ?? null);
      setHint("");
      setHintError(false);
    } catch (err) {
      setPreview(null);
      setHint(err instanceof Error ? err.message : "Could not load data summary.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const toggle = (key: ClearKey) => {
    setSelected((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const anySelected = OPTIONS.some((opt) => selected[opt.key]);

  const summaryFor = (key: ClearKey): string => {
    if (!preview) return "";
    if (key === "dailyCheckIns") {
      return preview.dailyCheckInCount === 0
        ? "No check-ins saved."
        : `${preview.dailyCheckInCount} check-in${preview.dailyCheckInCount === 1 ? "" : "s"} saved.`;
    }
    if (key === "nutritionPlans") {
      const parts: string[] = [];
      if (preview.hasNutritionPlan) parts.push("meal plans configured");
      if (preview.hasSupplements) parts.push("supplements listed");
      return parts.length ? parts.join("; ") + "." : "No meal or supplement data.";
    }
    const parts: string[] = [];
    if (preview.workoutProgramCount > 0) {
      parts.push(
        `${preview.workoutProgramCount} program${preview.workoutProgramCount === 1 ? "" : "s"}`
      );
    }
    if (preview.workoutSessionCount > 0) {
      parts.push(
        `${preview.workoutSessionCount} session${preview.workoutSessionCount === 1 ? "" : "s"}`
      );
    }
    return parts.length ? parts.join(", ") + "." : "No programs or sessions.";
  };

  const runClear = () => {
    if (!anySelected) {
      setHint("Select at least one category to clear.");
      setHintError(true);
      return;
    }

    const labels = OPTIONS.filter((opt) => selected[opt.key]).map((opt) => opt.label);
    const message = [
      `This will permanently delete: ${labels.join(", ")}.`,
      selected.dailyCheckIns
        ? "Weekly habits and your coaching roadmap will be reset to empty."
        : null,
      "This cannot be undone.",
    ]
      .filter(Boolean)
      .join("\n\n");

    confirmAction(
      "Clear selected data?",
      message,
      async () => {
        setClearing(true);
        setHint("");
        try {
          await apiFetch("/clear-data.php", {
            method: "POST",
            body: {
              ...selected,
              confirm: true,
            },
          });
          setSelected({
            dailyCheckIns: false,
            nutritionPlans: false,
            workoutPlans: false,
          });
          await loadPreview();
          onSaved("Selected data has been cleared.", "Cleared");
        } catch (err) {
          setHint(err instanceof Error ? err.message : "Could not clear data.");
          setHintError(true);
        } finally {
          setClearing(false);
        }
      },
      { confirmLabel: "Clear" }
    );
  };

  return (
    <Card>
      <SectionTitle style={{ marginBottom: 8 }}>Clear data</SectionTitle>
      <MutedText>
        Permanently remove selected entries from your account. Choose what to delete below.
      </MutedText>

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.accent} />
          <MutedText>Loading summary…</MutedText>
        </View>
      ) : (
        <View style={styles.options}>
          {OPTIONS.map((opt) => (
            <View key={opt.key} style={styles.optionBlock}>
              <CheckRow
                checked={selected[opt.key]}
                onPress={() => toggle(opt.key)}
                label={opt.label}
                description={opt.description}
                extra={opt.key === "dailyCheckIns" ? opt.extraWhenDaily : undefined}
              />
              {preview ? (
                <MutedText style={styles.previewLine}>{summaryFor(opt.key)}</MutedText>
              ) : null}
            </View>
          ))}
        </View>
      )}

      {hint ? <MutedText error={hintError} style={{ marginTop: 8 }}>{hint}</MutedText> : null}

      <PrimaryButton
        title="Clear selected data"
        onPress={runClear}
        loading={clearing}
        disabled={!anySelected || loading}
        style={{ marginTop: 12 }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  options: { marginTop: 14, gap: 14 },
  optionBlock: { gap: 6 },
  checkRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
  },
  checkBox: { fontSize: 22, lineHeight: 24, marginTop: 1 },
  checkText: { flex: 1, gap: 4 },
  checkLabel: { fontSize: 16, fontWeight: "600" },
  checkDesc: { fontSize: 13, lineHeight: 18 },
  checkExtra: { fontSize: 12, lineHeight: 16, fontStyle: "italic" },
  previewLine: { fontSize: 12, marginLeft: 4 },
});
