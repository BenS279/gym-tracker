import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  BACKGROUND_COLOR_OPTIONS,
  BUTTON_COLOR_OPTIONS,
  BUTTON_TEXT_COLOR_OPTIONS,
  normalizeSettings,
  PRESETS,
  TITLE_COLOR_OPTIONS,
  ThemeSettings,
} from "../../theme/colors";
import { useTheme } from "../../theme/ThemeContext";
import { Card } from "../Card";
import { ColorSwatchPicker } from "../ColorSwatchPicker";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SettingsSectionHeader } from "../SettingsSectionHeader";

interface AppearanceSectionProps {
  onSaved: (message: string) => void;
}

export function AppearanceSection({ onSaved }: AppearanceSectionProps) {
  const { settings, applySettings, saveSettings } = useTheme();
  const [draft, setDraft] = useState<ThemeSettings>(settings);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const updateDraft = useCallback(
    async (next: ThemeSettings) => {
      const normalized = normalizeSettings(next);
      setDraft(normalized);
      await applySettings(normalized);
    },
    [applySettings]
  );

  const setMode = (mode: "dark" | "light") => {
    updateDraft({ ...draft, mode });
  };

  const save = async () => {
    setSaving(true);
    setHint("");
    try {
      await saveSettings(draft);
      onSaved("Theme saved.");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save theme.");
      setHintError(true);
    } finally {
      setSaving(false);
    }
  };

  const preset = PRESETS[draft.mode];

  return (
    <Card>
      <SettingsSectionHeader
        title="Appearance"
        actions={<PrimaryButton title="Save theme" onPress={save} loading={saving} />}
      />
      <MutedText style={{ marginTop: 8 }}>
        Choose light or dark mode, then pick background, button, title, and button text colours
        from the palettes below.
      </MutedText>

      <MutedText style={styles.fieldLabel}>Theme mode</MutedText>
      <View style={styles.modeRow}>
        <GhostButton
          title="Dark"
          active={draft.mode === "dark"}
          onPress={() => setMode("dark")}
          style={styles.modeBtn}
        />
        <GhostButton
          title="Light"
          active={draft.mode === "light"}
          onPress={() => setMode("light")}
          style={styles.modeBtn}
        />
      </View>

      <ColorSwatchPicker
        label="Background colour"
        value={draft.backgroundColor}
        options={BACKGROUND_COLOR_OPTIONS[draft.mode]}
        defaultPreview={preset.bg}
        onChange={(backgroundColor) => updateDraft({ ...draft, backgroundColor })}
      />

      <ColorSwatchPicker
        label="Button colour"
        value={draft.buttonColor}
        options={BUTTON_COLOR_OPTIONS}
        defaultPreview={preset.buttonBg}
        onChange={(buttonColor) => updateDraft({ ...draft, buttonColor })}
      />

      <ColorSwatchPicker
        label="Title text colour"
        value={draft.titleColor}
        options={TITLE_COLOR_OPTIONS[draft.mode]}
        defaultPreview={preset.text}
        onChange={(titleColor) => updateDraft({ ...draft, titleColor })}
      />

      <ColorSwatchPicker
        label="Button text colour"
        value={draft.buttonTextColor}
        options={BUTTON_TEXT_COLOR_OPTIONS}
        defaultPreview={preset.buttonText}
        onChange={(buttonTextColor) => updateDraft({ ...draft, buttonTextColor })}
      />

      {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { marginTop: 12, marginBottom: 6 },
  modeRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  modeBtn: { flex: 1 },
});
