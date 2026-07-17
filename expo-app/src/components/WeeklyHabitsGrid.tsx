import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  formatAvg,
  formatCell,
  type DailyLogEntry,
  type FormField,
} from "../lib/dailyFormConfig";
import { DAY_LABELS } from "../lib/date";
import type { BodyweightUnit } from "../lib/units";
import { useColors } from "../theme/ThemeContext";
import type { SourcedHabitRow } from "../lib/weeklyHabitsSources";

interface WeeklyHabitsGridProps {
  fields?: FormField[];
  entries?: (DailyLogEntry | null)[];
  sourcedRows?: SourcedHabitRow[];
  bodyweightUnit?: BodyweightUnit;
}

interface TextPopupState {
  title: string;
  subtitle: string;
  text: string;
}

const COMPACT_WIDTH = 720;
const MAX_INLINE_CHARS_COMPACT = 8;
const MAX_INLINE_CHARS = 12;

function isExpandableTextField(field: FormField): boolean {
  return field.type === "text" || field.type === "textarea";
}

function maxInlineChars(compact: boolean): number {
  return compact ? MAX_INLINE_CHARS_COMPACT : MAX_INLINE_CHARS;
}

function isLongText(text: string, compact: boolean): boolean {
  if (text.includes("\n")) return true;
  return text.length > maxInlineChars(compact);
}

function cellText(field: FormField, val: unknown, bodyweightUnit: BodyweightUnit): string {
  return formatCell(field, val, bodyweightUnit);
}

function TextNotePopup({
  popup,
  onClose,
}: {
  popup: TextPopupState | null;
  onClose: () => void;
}) {
  const colors = useColors();

  if (!popup) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.dialog, { backgroundColor: colors.panel, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <>
            <Text style={[styles.dialogTitle, { color: colors.text }]}>{popup.title}</Text>
            <Text style={[styles.dialogSubtitle, { color: colors.muted }]}>{popup.subtitle}</Text>
            <ScrollView style={styles.dialogScroll} bounces={false}>
              <Text style={[styles.dialogBody, { color: colors.text }]} selectable>
                {popup.text}
              </Text>
            </ScrollView>
            <Pressable
              style={[styles.closeBtn, { backgroundColor: colors.accent }]}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </Pressable>
          </>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function WeeklyHabitsGrid({
  fields = [],
  entries = [],
  sourcedRows,
  bodyweightUnit = "kg",
}: WeeklyHabitsGridProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const compact = width < COMPACT_WIDTH;
  const [textPopup, setTextPopup] = useState<TextPopupState | null>(null);

  const dayLabels = DAY_LABELS.map((label) => (compact ? label.slice(0, 3) : label));

  if (sourcedRows) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={[styles.table, { borderColor: colors.border, minWidth: compact ? 640 : undefined }]}>
        <View style={[styles.row, styles.headRow, { borderBottomColor: colors.border }]}>
          <View style={styles.labelCol}>
            <Text style={[styles.headText, { color: colors.muted }]}> </Text>
          </View>
          {dayLabels.map((label) => (
            <View key={label} style={styles.dayCol}>
              <Text
                style={[
                  styles.headText,
                  compact && styles.headTextCompact,
                  { color: colors.muted },
                ]}
              >
                {label}
              </Text>
            </View>
          ))}
          <View style={styles.avgCol}>
            <Text style={[styles.headText, styles.avgHead, { color: colors.muted }]}>Avg</Text>
          </View>
        </View>

        {sourcedRows.map((row, rowIdx) => {
          const isLast = rowIdx === sourcedRows.length - 1;
          return (
            <View
              key={row.key}
              style={[
                styles.row,
                !isLast && styles.rowBorder,
                !isLast && { borderBottomColor: colors.border },
              ]}
            >
              <View style={styles.labelCol}>
                <Text
                  style={[
                    styles.rowLabel,
                    compact && styles.rowLabelCompact,
                    { color: colors.text },
                  ]}
                  numberOfLines={2}
                >
                  {row.label}
                </Text>
              </View>
              {row.cells.map((text, idx) => {
                const filled = text.length > 0;
                return (
                  <View key={`${row.key}-${idx}`} style={styles.dayCol}>
                    <Text
                      style={[
                        styles.cell,
                        compact && styles.cellCompact,
                        filled
                          ? { color: colors.text, fontWeight: "700" }
                          : { color: colors.muted },
                      ]}
                      numberOfLines={2}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {filled ? text : "—"}
                    </Text>
                  </View>
                );
              })}
              <View style={styles.avgCol}>
                <Text
                  style={[
                    styles.avgCell,
                    compact && styles.avgCellCompact,
                    { color: colors.accent },
                  ]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {row.average || "—"}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      </ScrollView>
    );
  }

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={[styles.table, { borderColor: colors.border, minWidth: compact ? 640 : undefined }]}>
        <View style={[styles.row, styles.headRow, { borderBottomColor: colors.border }]}>
          <View style={styles.labelCol}>
            <Text style={[styles.headText, { color: colors.muted }]}> </Text>
          </View>
          {dayLabels.map((label) => (
            <View key={label} style={styles.dayCol}>
              <Text
                style={[
                  styles.headText,
                  compact && styles.headTextCompact,
                  { color: colors.muted },
                ]}
              >
                {label}
              </Text>
            </View>
          ))}
          <View style={styles.avgCol}>
            <Text style={[styles.headText, styles.avgHead, { color: colors.muted }]}>Avg</Text>
          </View>
        </View>

        {fields.map((field, rowIdx) => {
          const expandableText = isExpandableTextField(field);
          const isLast = rowIdx === fields.length - 1;
          return (
            <View
              key={field.key}
              style={[
                styles.row,
                !isLast && styles.rowBorder,
                !isLast && { borderBottomColor: colors.border },
              ]}
            >
              <View style={styles.labelCol}>
                <Text
                  style={[
                    styles.rowLabel,
                    compact && styles.rowLabelCompact,
                    { color: colors.text },
                  ]}
                  numberOfLines={2}
                >
                  {field.label}
                </Text>
              </View>

              {entries.map((entry, idx) => {
                const val = entry ? entry[field.key] : null;
                const text = cellText(field, val, bodyweightUnit);
                const filled = text.length > 0;
                const dayLabel = dayLabels[idx] ?? DAY_LABELS[idx];

                if (expandableText && filled && isLongText(text, compact)) {
                  return (
                    <View key={`${field.key}-${idx}`} style={styles.dayCol}>
                      <Pressable
                        style={styles.noteBtn}
                        onPress={() =>
                          setTextPopup({
                            title: field.label,
                            subtitle: dayLabel,
                            text,
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`View ${field.label} for ${dayLabel}`}
                      >
                        <Ionicons name="document-text-outline" size={20} color={colors.accent} />
                      </Pressable>
                    </View>
                  );
                }

                return (
                  <View key={`${field.key}-${idx}`} style={styles.dayCol}>
                    <Text
                      style={[
                        styles.cell,
                        compact && styles.cellCompact,
                        filled
                          ? { color: colors.text, fontWeight: "700" }
                          : { color: colors.muted },
                      ]}
                      numberOfLines={2}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {filled ? text : "—"}
                    </Text>
                  </View>
                );
              })}

              <View style={styles.avgCol}>
                <Text
                  style={[
                    styles.avgCell,
                    compact && styles.avgCellCompact,
                    { color: colors.accent },
                  ]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {formatAvg(field, entries, bodyweightUnit) || "—"}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      </ScrollView>

      <TextNotePopup popup={textPopup} onClose={() => setTextPopup(null)} />
    </>
  );
}

const COL = {
  label: 1.8,
  day: 0.85,
  avg: 0.9,
} as const;

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
  },
  table: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    minHeight: 46,
  },
  headRow: {
    minHeight: 38,
    borderBottomWidth: 1,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  labelCol: {
    flex: COL.label,
    minWidth: 0,
    paddingRight: 6,
    paddingLeft: 2,
    justifyContent: "center",
  },
  dayCol: {
    flex: COL.day,
    minWidth: 44,
    paddingHorizontal: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  avgCol: {
    flex: COL.avg,
    minWidth: 48,
    paddingLeft: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  headText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    width: "100%",
  },
  headTextCompact: {
    fontSize: 12,
  },
  avgHead: {
    textAlign: "center",
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
  },
  rowLabelCompact: {
    fontSize: 13,
    lineHeight: 17,
  },
  cell: {
    fontSize: 14,
    lineHeight: 18,
    textAlign: "center",
    width: "100%",
  },
  cellCompact: {
    fontSize: 13,
    lineHeight: 17,
  },
  avgCell: {
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
    width: "100%",
  },
  avgCellCompact: {
    fontSize: 12,
  },
  noteBtn: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 32,
    minHeight: 32,
    borderRadius: 8,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  dialog: {
    width: "100%",
    maxWidth: 360,
    maxHeight: "70%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 8,
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  dialogSubtitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  dialogScroll: {
    maxHeight: 240,
  },
  dialogBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  closeBtn: {
    marginTop: 4,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  closeBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
});
