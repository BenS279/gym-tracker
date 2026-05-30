import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { Screen } from "../../src/components/Screen";
import { SectionTitle } from "../../src/components/SectionTitle";
import {
  BODYWEIGHT_UNIT_OPTIONS,
  WEIGHT_UNIT_OPTIONS,
  type BodyweightUnit,
  type WeightUnit,
} from "../../src/lib/units";
import { useUnits } from "../../src/theme/UnitsContext";
import { useTheme } from "../../src/theme/ThemeContext";

function UnitOptionGroup<T extends string>({
  title,
  description,
  value,
  options,
  onChange,
}: {
  title: string;
  description: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.group}>
      <Text style={[styles.groupTitle, { color: colors.text }]}>{title}</Text>
      <MutedText>{description}</MutedText>
      <View style={styles.optionList}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.option,
                {
                  borderColor: active ? colors.accent : colors.border,
                  backgroundColor: active ? `${colors.accent}18` : colors.pillBg,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.optionText, { color: colors.text }]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function ProfileUnitsScreen() {
  const { colors } = useTheme();
  const { weightUnit, bodyweightUnit, saveUnits, loading } = useUnits();
  const [liftUnit, setLiftUnit] = useState<WeightUnit>(weightUnit);
  const [bodyUnit, setBodyUnit] = useState<BodyweightUnit>(bodyweightUnit);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    setLiftUnit(weightUnit);
    setBodyUnit(bodyweightUnit);
  }, [weightUnit, bodyweightUnit]);

  const save = useCallback(async () => {
    setSaving(true);
    setHint("");
    setError(false);
    try {
      await saveUnits({ weightUnit: liftUnit, bodyweightUnit: bodyUnit });
      setHint("Units saved. They apply across check-ins, progress charts, and workouts.");
    } catch (err) {
      setError(true);
      setHint(err instanceof Error ? err.message : "Could not save units.");
    } finally {
      setSaving(false);
    }
  }, [bodyUnit, liftUnit, saveUnits]);

  return (
    <Screen centered>
      <AppHeader
        title="Units"
        subtitle="Choose how weights appear across the app."
        back
        showSettings={false}
        showNotifications={false}
      />

      <Card>
        <SectionTitle>Measurement preferences</SectionTitle>
        <MutedText style={styles.intro}>
          Values are stored consistently behind the scenes. Changing units only affects how
          numbers are shown and entered.
        </MutedText>

        <UnitOptionGroup
          title="Lifted weight"
          description="Used during workout sessions for barbell and dumbbell sets."
          value={liftUnit}
          options={WEIGHT_UNIT_OPTIONS}
          onChange={setLiftUnit}
        />

        <UnitOptionGroup
          title="Bodyweight"
          description="Used for daily check-ins, weekly habits, progress charts, and coaching roadmap."
          value={bodyUnit}
          options={BODYWEIGHT_UNIT_OPTIONS}
          onChange={setBodyUnit}
        />

        <PrimaryButton
          title={saving ? "Saving…" : "Save units"}
          onPress={save}
          disabled={saving || loading}
          style={{ marginTop: 16 }}
        />
        {hint ? (
          <MutedText error={error} style={{ marginTop: 10 }}>
            {hint}
          </MutedText>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {
    marginBottom: 8,
  },
  group: {
    marginTop: 18,
    gap: 8,
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  optionList: {
    gap: 8,
  },
  option: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
