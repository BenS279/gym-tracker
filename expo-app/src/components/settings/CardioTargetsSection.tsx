import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { apiFetch } from "../../api/client";
import { Card } from "../Card";
import { FormInput } from "../FormInput";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SettingsSectionHeader } from "../SettingsSectionHeader";
import { syncCardioTargetsToRoadmap } from "../../lib/roadmapMealSync";

interface CardioTargets {
  stepsTarget?: number;
  cardioCalories?: number;
  cardioSessions?: number;
}

interface CardioTargetsSectionProps {
  onSaved: (message: string) => void;
}

export function CardioTargetsSection({ onSaved }: CardioTargetsSectionProps) {
  const [stepsTarget, setStepsTarget] = useState("10000");
  const [cardioCalories, setCardioCalories] = useState("200");
  const [cardioSessions, setCardioSessions] = useState("4");
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [saving, setSaving] = useState(false);

  const fill = (targets: CardioTargets) => {
    setStepsTarget(String(targets.stepsTarget ?? 10000));
    setCardioCalories(String(targets.cardioCalories ?? 200));
    setCardioSessions(String(targets.cardioSessions ?? 4));
  };

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ targets: CardioTargets }>("/cardio-targets.php");
      fill(data.targets || {});
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load targets.");
      setHintError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    setHint("");
    try {
      const payload = {
        stepsTarget: Number(stepsTarget),
        cardioCalories: Number(cardioCalories),
        cardioSessions: Number(cardioSessions),
      };
      const data = await apiFetch<{ targets: CardioTargets }>("/cardio-targets.php", {
        method: "POST",
        body: payload,
      });
      fill(data.targets || payload);
      try {
        await syncCardioTargetsToRoadmap(data.targets || payload);
      } catch {
        /* roadmap sync is best-effort */
      }
      onSaved("Targets saved.");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save targets.");
      setHintError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <SettingsSectionHeader
        title="Cardio & Steps targets"
        actions={<PrimaryButton title="Save targets" onPress={save} loading={saving} />}
      />
      <MutedText style={{ marginTop: 8 }}>
        Weekly targets shown at the top of the Cardio & Steps page.
      </MutedText>

      <View style={styles.form}>
        <FormInput
          label="Steps target"
          value={stepsTarget}
          onChangeText={setStepsTarget}
          keyboardType="number-pad"
          placeholder="e.g. 10000"
        />
        <FormInput
          label="Cardio calories (per session)"
          value={cardioCalories}
          onChangeText={setCardioCalories}
          keyboardType="number-pad"
          placeholder="e.g. 200"
        />
        <FormInput
          label="Sessions per week"
          value={cardioSessions}
          onChangeText={setCardioSessions}
          keyboardType="number-pad"
          placeholder="e.g. 4"
        />
      </View>

      {hint ? <MutedText error={hintError} style={{ marginTop: 10 }}>{hint}</MutedText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { marginTop: 12, gap: 10 },
});
