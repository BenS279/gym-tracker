import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from "react-native";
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

const COL_FLEX = {
  name: 1.55,
  dosage: 1,
  when: 1.15,
} as const;

function SupplementsReadOnlyTable({
  items,
}: {
  items: Supplement[];
}) {
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();
  const compact = screenWidth < 420;
  const headFontSize = compact ? 10 : 11;
  const cellFontSize = compact ? 13 : 14;

  return (
    <View style={styles.table}>
      <View style={[styles.tableRow, styles.tableHead]}>
        {[
          { key: "name", label: compact ? "Name" : "Supplement", flex: COL_FLEX.name },
          { key: "dosage", label: "Dosage", flex: COL_FLEX.dosage },
          { key: "when", label: compact ? "When" : "When to take", flex: COL_FLEX.when },
        ].map((col) => (
          <Text
            key={col.key}
            style={[
              styles.headCell,
              { flex: col.flex, color: colors.muted, fontSize: headFontSize },
            ]}
          >
            {col.label}
          </Text>
        ))}
      </View>
      {items.map((item, idx) => (
        <View key={idx} style={[styles.tableRow, { borderColor: colors.border }]}>
          <Text
            style={[styles.cell, { flex: COL_FLEX.name, color: colors.text, fontSize: cellFontSize }]}
            numberOfLines={3}
          >
            {item.name || "—"}
          </Text>
          <Text
            style={[styles.cell, { flex: COL_FLEX.dosage, color: colors.text, fontSize: cellFontSize }]}
            numberOfLines={2}
          >
            {item.dosage || "—"}
          </Text>
          <Text
            style={[styles.cell, { flex: COL_FLEX.when, color: colors.text, fontSize: cellFontSize }]}
            numberOfLines={2}
          >
            {item.whenToTake || "—"}
          </Text>
        </View>
      ))}
    </View>
  );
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
            <SupplementsReadOnlyTable items={items} />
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
  table: { marginTop: 12, width: "100%" },
  tableRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableHead: {
    borderBottomWidth: 1,
    paddingBottom: 8,
    alignItems: "flex-end",
  },
  headCell: {
    minWidth: 0,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  cell: { minWidth: 0, lineHeight: 20 },
});
