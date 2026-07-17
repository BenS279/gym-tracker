import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  BACKGROUND_COLOR_OPTIONS,
  BUTTON_COLOR_OPTIONS,
  BUTTON_TEXT_COLOR_OPTIONS,
  normalizeHex,
  normalizeSettings,
  PRESETS,
  TITLE_COLOR_OPTIONS,
  ThemeSettings,
} from "../../theme/colors";
import { useTheme } from "../../theme/ThemeContext";
import { Card } from "../Card";
import { ColorSwatchPicker } from "../ColorSwatchPicker";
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

  const preset = PRESETS.light;

  return (
    <Card>
      <SettingsSectionHeader
        title="Appearance"
        actions={<PrimaryButton title="Save theme" onPress={save} loading={saving} />}
      />
      <MutedText style={{ marginTop: 8 }}>
        Pick background, button, title, and button text colours from the palettes below, or choose
        your own custom colour.
      </MutedText>

      <ColorSwatchPicker
        label="Background colour"
        value={draft.backgroundColor}
        options={BACKGROUND_COLOR_OPTIONS.light}
        defaultPreview={preset.bg}
        onChange={(backgroundColor) => updateDraft({ ...draft, backgroundColor })}
        allowCustom
      />

      <ColorSwatchPicker
        label="Button colour"
        value={draft.buttonColor}
        options={BUTTON_COLOR_OPTIONS}
        defaultPreview={preset.buttonBg}
        onChange={(buttonColor) => updateDraft({ ...draft, buttonColor })}
        allowCustom
      />

      <ColorSwatchPicker
        label="Title text colour"
        value={draft.titleColor}
        options={TITLE_COLOR_OPTIONS.light}
        defaultPreview={preset.text}
        onChange={(titleColor) => updateDraft({ ...draft, titleColor })}
        allowCustom
      />

      <ColorSwatchPicker
        label="Button text colour"
        value={draft.buttonTextColor}
        options={BUTTON_TEXT_COLOR_OPTIONS}
        defaultPreview={preset.buttonText}
        onChange={(buttonTextColor) => updateDraft({ ...draft, buttonTextColor })}
        allowCustom
      />

      {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}
    </Card>
  );
}
