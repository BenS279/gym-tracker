import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { useColors } from "../src/theme/ThemeContext";

interface Supplement {
  name?: string;
  dosage?: string;
  whenToTake?: string;
}

export default function SupplementsScreen() {
  const colors = useColors();
  const [items, setItems] = useState<Supplement[]>([]);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ supplements: Supplement[] }>("/supplements.php");
      setItems(Array.isArray(data.supplements) ? data.supplements : []);
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load supplements.");
      setHintError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen>
      <AppHeader subtitle="Supplements" back />

      <Card>
        <SectionTitle style={{ marginBottom: 0 }}>My supplements</SectionTitle>
        <MutedText style={{ marginTop: 8 }}>
          To add or edit supplements, go to Settings.
        </MutedText>

        {items.length === 0 ? (
          <MutedText style={{ marginTop: 12 }}>
            No supplements yet. Add them in Settings.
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
      </Card>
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
