import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { SupplementsEditorSection } from "../src/components/settings/SupplementsEditorSection";
import { canManageSupplements } from "../src/lib/coachingAccess";
import { useAuth } from "../src/theme/AuthContext";
import { useColors } from "../src/theme/ThemeContext";

interface Supplement {
  name?: string;
  dosage?: string;
  whenToTake?: string;
}

export default function SupplementsScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const supplementsEditable = canManageSupplements(user);
  const isCoached = Boolean(user?.coaching?.isCoached);
  const [items, setItems] = useState<Supplement[]>([]);
  const [loading, setLoading] = useState(true);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [saveToast, setSaveToast] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ supplements: Supplement[] }>("/supplements.php");
      setItems(Array.isArray(data.supplements) ? data.supplements : []);
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load supplements.");
      setHintError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaved = (message: string) => {
    setSaveToast(message);
    void load();
  };

  return (
    <Screen>
      <AppHeader
        subtitle="Supplements"
        back
        title={isCoached && !supplementsEditable ? "Your supplement plan" : "My supplements"}
      />

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      ) : !supplementsEditable ? (
        <Card>
          <SectionTitle style={{ marginBottom: 0 }}>Coach-managed list</SectionTitle>
          <MutedText style={{ marginTop: 8 }}>
            Your coach sets and updates your supplements. Contact them if you need changes.
          </MutedText>

          {items.length === 0 ? (
            <MutedText style={{ marginTop: 12 }}>
              No supplements assigned yet. Your coach will add them when ready.
            </MutedText>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
              <View>
                <View style={[styles.row, styles.headRow]}>
                  {["Supplement", "Dosage", "When to take"].map((h) => (
                    <Text key={h} style={[styles.headCell, { color: colors.muted }]}>
                      {h}
                    </Text>
                  ))}
                </View>
                {items.map((item, idx) => (
                  <View key={idx} style={[styles.row, { borderColor: colors.border }]}>
                    <Text style={[styles.cell, { color: colors.text }]}>{item.name || "—"}</Text>
                    <Text style={[styles.cell, { color: colors.text }]}>{item.dosage || "—"}</Text>
                    <Text style={[styles.cell, { color: colors.text }]}>
                      {item.whenToTake || "—"}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}

          {hint ? <MutedText error={hintError} style={{ marginTop: 10 }}>{hint}</MutedText> : null}
          {hintError ? (
            <PrimaryButton title="Try again" onPress={load} style={{ marginTop: 12 }} />
          ) : null}
        </Card>
      ) : (
        <>
          <MutedText style={{ marginBottom: 8 }}>
            Track vitamins and supplements you take. Changes are saved to your coaching roadmap.
          </MutedText>
          <SupplementsEditorSection onSaved={handleSaved} />
          {saveToast ? (
            <MutedText style={{ marginTop: 8 }}>{saveToast}</MutedText>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    minWidth: 480,
  },
  headRow: { marginBottom: 4 },
  headCell: {
    width: 150,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  cell: { width: 150, fontSize: 14 },
});
