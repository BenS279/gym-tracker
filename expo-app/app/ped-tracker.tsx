import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { CheckInDateField } from "../src/components/CheckInDateField";
import { GhostButton } from "../src/components/GhostButton";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import * as DevDate from "../src/lib/devDate";
import { confirmAction } from "../src/lib/confirm";
import { pickImageDataUrl } from "../src/lib/pickImage";
import {
  EMPTY_HORMONES,
  HORMONE_FIELDS,
  doseUnitLabel,
  emptyPedEntry,
  entryDisplayTitle,
  formatDelta,
  formatValue,
  isPartialDecimalInput,
  parseDecimalInput,
  type PedBloodworkEntry,
  type PedCompareResult,
  type PedCompoundDefinition,
  type PedCompoundDose,
  type PedCompoundId,
  type PedPlanEstimate,
  type PedRangeStatus,
  type PedSoftAlert,
} from "../src/lib/pedTracker";
import {
  convertHormonesToCanonical,
  HORMONE_UNIT_CONFIG,
  convertHormonesFromCanonical,
  fromCanonicalHormoneValue,
  resolveHormoneUnit,
  toCanonicalHormoneValue,
  type PedHormoneKey,
} from "../src/lib/pedHormoneUnits";
import {
  classifyHormoneValue,
  formatPercentDelta,
  formatReferenceRange,
  rangeStatusLabel,
  softAlertsForEntry,
} from "../src/lib/pedReferenceRanges";
import { useColors } from "../src/theme/ThemeContext";

type TabKey = "log" | "compare" | "plan";

function TabSegment({
  label,
  selected,
  onPress,
  position,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  position: "left" | "middle" | "right";
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.segment,
        position === "left" ? styles.segmentLeft : null,
        position === "right" ? styles.segmentRight : null,
        {
          backgroundColor: selected ? colors.pillBg : "transparent",
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.segmentLabel,
          { color: selected ? colors.text : colors.muted, fontWeight: selected ? "700" : "500" },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function formatStoredHormone(entry: PedBloodworkEntry, key: PedHormoneKey): string {
  const canonical = entry.hormones[key];
  if (canonical == null) return "—";
  const unit = resolveHormoneUnit(key, entry.hormoneUnits?.[key]);
  const display = fromCanonicalHormoneValue(key, canonical, unit);
  return formatValue(display, unit);
}

function normalizeEntryForDisplay(raw: PedBloodworkEntry): PedBloodworkEntry {
  const units = raw.hormoneUnits ?? {};
  return {
    ...raw,
    hormoneUnits: units,
    hormones: convertHormonesFromCanonical(raw.hormones, units),
  };
}

function buildSaveBody(entry: PedBloodworkEntry, date: string) {
  return {
    date,
    entryName: entry.entryName?.trim() || null,
    labName: entry.labName?.trim() || null,
    bloodworkPhoto: entry.bloodworkPhoto,
    hormones: entry.hormones,
    hormoneUnits: entry.hormoneUnits,
    bodyFatPercent: entry.bodyFatPercent,
    compounds: entry.compounds,
    pinsPerWeek: entry.pinsPerWeek,
    notes: entry.notes?.trim() || null,
  };
}

function HormoneField({
  hormoneKey,
  label,
  unit,
  unitOptions,
  value,
  onChangeValue,
  onChangeUnit,
}: {
  hormoneKey: PedHormoneKey;
  label: string;
  unit: string;
  unitOptions: Array<{ id: string; label: string }>;
  value: number | null;
  onChangeValue: (value: number | null) => void;
  onChangeUnit: (unit: string) => void;
}) {
  const colors = useColors();
  const [draft, setDraft] = useState(value != null ? String(value) : "");

  useEffect(() => {
    const parsed = parseDecimalInput(draft);
    if (isPartialDecimalInput(draft) && parsed === value) return;
    if (parsed != null && value != null && parsed === value) return;
    const next = value == null ? "" : String(value);
    if (draft !== next) setDraft(next);
  }, [draft, value]);

  useEffect(() => {
    setDraft(value == null ? "" : String(value));
  }, [unit, hormoneKey]);

  return (
    <View style={styles.field}>
      <MutedText>{label}</MutedText>
      <TextInput
        style={[
          styles.input,
          { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
        ]}
        value={draft}
        onChangeText={(text) => {
          if (text !== "" && !/^\d*[.,]?\d*$/.test(text)) return;
          setDraft(text);
          onChangeValue(parseDecimalInput(text));
        }}
        onBlur={() => {
          if (isPartialDecimalInput(draft)) {
            const parsed = parseDecimalInput(draft);
            setDraft(parsed == null ? "" : String(parsed));
          }
        }}
        keyboardType="decimal-pad"
        placeholder={`Optional (${unit})`}
        placeholderTextColor={colors.muted}
      />
      {unitOptions.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {unitOptions.map((option) => {
            const selected = option.id === unit;
            return (
              <Pressable
                key={option.id}
                onPress={() => {
                  if (option.id === unit) return;
                  if (value != null) {
                    const canonical = toCanonicalHormoneValue(hormoneKey, value, unit);
                    onChangeValue(fromCanonicalHormoneValue(hormoneKey, canonical, option.id));
                  }
                  onChangeUnit(option.id);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? colors.pillBg : colors.inputBg,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: selected ? colors.text : colors.muted,
                    fontWeight: selected ? "700" : "500",
                    fontSize: 12,
                  }}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <MutedText style={{ fontSize: 12 }}>Unit: {unit}</MutedText>
      )}
      <MutedText style={{ fontSize: 11 }}>Typical ref: {formatReferenceRange(hormoneKey)}</MutedText>
    </View>
  );
}

function rangeStatusColor(status: PedRangeStatus, colors: ReturnType<typeof useColors>): string {
  if (status === "high" || status === "low") return colors.error;
  if (status === "normal") return colors.accent;
  return colors.muted;
}

function RangeBadge({ status }: { status: PedRangeStatus }) {
  const colors = useColors();
  if (status === "unknown") return null;
  const label = rangeStatusLabel(status);
  return (
    <Text
      style={{
        fontSize: 10,
        fontWeight: "600",
        color: rangeStatusColor(status, colors),
        marginTop: 2,
      }}
    >
      {label}
    </Text>
  );
}

function SoftAlertsPanel({ alerts, title }: { alerts: PedSoftAlert[]; title?: string }) {
  const colors = useColors();
  if (!alerts.length) return null;
  return (
    <View style={[styles.alertsPanel, { borderColor: colors.border, backgroundColor: colors.inputBg }]}>
      {title ? (
        <Text style={{ color: colors.text, fontWeight: "600", marginBottom: 6 }}>{title}</Text>
      ) : null}
      {alerts.map((alert) => (
        <View key={alert.message} style={styles.alertRow}>
          <Text
            style={{
              color: alert.level === "caution" ? colors.error : colors.muted,
              fontSize: 13,
              flex: 1,
            }}
          >
            {alert.level === "caution" ? "⚠ " : "ℹ "}
            {alert.message}
          </Text>
        </View>
      ))}
      <MutedText style={{ fontSize: 11, marginTop: 6 }}>
        Reference ranges are typical adult male lab values for context only — not a diagnosis.
      </MutedText>
    </View>
  );
}

function formatPlannedStack(
  compounds: PedCompoundDose[],
  catalog: PedCompoundDefinition[]
): string {
  if (!compounds.length) return "None logged";
  return (
    compounds
      .map((item) => {
        const def = catalog.find((row) => row.id === item.compoundId);
        return def ? `${def.name} ${item.dose} ${doseUnitLabel(def.doseUnit)}` : null;
      })
      .filter(Boolean)
      .join(" · ") || "None logged"
  );
}

function EstimatedLabsTable({
  rows,
}: {
  rows: Array<{
    key: string;
    label: string;
    unit: string;
    value: number | null;
    referenceLabel: string;
    rangeStatus: PedRangeStatus;
    confidence: string;
  }>;
}) {
  const colors = useColors();
  return (
    <View style={[styles.compareTable, { borderColor: colors.border }]}>
      <View style={[styles.compareTableRow, styles.compareTableHeader, { borderBottomColor: colors.border }]}>
        <Text style={[styles.compareCellMarker, { color: colors.muted }]}>Marker</Text>
        <Text style={[styles.compareCellWide, { color: colors.muted }]}>Estimated</Text>
        <Text style={[styles.compareCellStatus, { color: colors.muted }]}>Ref</Text>
      </View>
      {rows.map((row) => {
        if (row.value == null) return null;
        return (
          <View key={row.key} style={[styles.compareTableRow, { borderBottomColor: colors.border }]}>
            <View style={styles.compareCellMarker}>
              <Text style={{ color: colors.text, fontWeight: "600", fontSize: 13 }}>{row.label}</Text>
              <MutedText style={{ fontSize: 10, marginTop: 2 }}>{row.referenceLabel}</MutedText>
            </View>
            <View style={styles.compareCellWide}>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>
                {formatValue(row.value, row.unit)}
              </Text>
              <MutedText style={{ fontSize: 10, marginTop: 2 }}>{row.confidence} confidence</MutedText>
            </View>
            <View style={styles.compareCellStatus}>
              <RangeBadge status={row.rangeStatus} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ComparePickerRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return <DatePickerRow label={label} value={value} options={options} onChange={onChange} />;
}

function CompareSideBySideTable({
  entryALabel,
  entryBLabel,
  rows,
}: {
  entryALabel: string;
  entryBLabel: string;
  rows: Array<{
    key: string;
    label: string;
    unit: string;
    valueA: number | null;
    valueB: number | null;
    delta: number | null;
    percentDelta: number | null;
    referenceLabel: string;
    rangeA: PedRangeStatus;
    rangeB: PedRangeStatus;
  }>;
}) {
  const colors = useColors();
  return (
    <View style={[styles.compareTable, { borderColor: colors.border }]}>
      <View style={[styles.compareTableRow, styles.compareTableHeader, { borderBottomColor: colors.border }]}>
        <Text style={[styles.compareCellMarker, { color: colors.muted }]}>Marker</Text>
        <Text style={[styles.compareCell, { color: colors.muted }]} numberOfLines={2}>
          {entryALabel}
        </Text>
        <Text style={[styles.compareCell, { color: colors.muted }]} numberOfLines={2}>
          {entryBLabel}
        </Text>
        <Text style={[styles.compareCellDelta, { color: colors.muted }]}>Change</Text>
      </View>
      {rows.map((row) => {
        if (row.valueA == null && row.valueB == null) return null;
        const changeText =
          row.delta == null
            ? "—"
            : row.percentDelta != null
              ? `${formatDelta(row.delta)} (${formatPercentDelta(row.percentDelta)})`
              : formatDelta(row.delta);
        return (
          <View key={row.key}>
            <View style={[styles.compareTableRow, { borderBottomColor: colors.border }]}>
              <View style={styles.compareCellMarker}>
                <Text style={{ color: colors.text, fontWeight: "600", fontSize: 13 }}>{row.label}</Text>
                <MutedText style={{ fontSize: 10, marginTop: 2 }}>Ref: {row.referenceLabel}</MutedText>
              </View>
              <View style={styles.compareCell}>
                <Text style={{ color: colors.text, fontSize: 12 }}>{formatValue(row.valueA, row.unit)}</Text>
                <RangeBadge status={row.rangeA} />
              </View>
              <View style={styles.compareCell}>
                <Text style={{ color: colors.text, fontSize: 12 }}>{formatValue(row.valueB, row.unit)}</Text>
                <RangeBadge status={row.rangeB} />
              </View>
              <Text
                style={[
                  styles.compareCellDelta,
                  {
                    color:
                      row.delta == null
                        ? colors.muted
                        : row.delta > 0
                          ? colors.accent
                          : row.delta < 0
                            ? colors.error
                            : colors.muted,
                    fontWeight: "600",
                  },
                ]}
              >
                {changeText}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function DatePickerRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (date: string) => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <MutedText>{label}</MutedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? colors.pillBg : colors.inputBg,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={{ color: selected ? colors.text : colors.muted, fontWeight: selected ? "700" : "500" }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function CompoundEditor({
  compounds,
  catalog,
  selected,
  onChangeSelected,
}: {
  compounds: PedCompoundDose[];
  catalog: PedCompoundDefinition[];
  selected: PedCompoundDose[];
  onChangeSelected: (next: PedCompoundDose[]) => void;
}) {
  const colors = useColors();

  const toggleCompound = (compound: PedCompoundDefinition) => {
    const exists = selected.find((item) => item.compoundId === compound.id);
    if (exists) {
      onChangeSelected(selected.filter((item) => item.compoundId !== compound.id));
      return;
    }
    onChangeSelected([
      ...selected,
      { compoundId: compound.id, dose: compound.recommended.typical },
    ]);
  };

  const updateDose = (compoundId: PedCompoundId, text: string) => {
    const trimmed = text.trim();
    const dose = trimmed ? Number(trimmed.replace(",", ".")) : 0;
    onChangeSelected(
      selected.map((item) =>
        item.compoundId === compoundId
          ? { ...item, dose: Number.isFinite(dose) && dose > 0 ? Math.round(dose * 10) / 10 : item.dose }
          : item
      )
    );
  };

  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {catalog.map((compound) => {
          const active = selected.some((item) => item.compoundId === compound.id);
          return (
            <Pressable
              key={compound.id}
              onPress={() => toggleCompound(compound)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.pillBg : colors.inputBg,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={{ color: active ? colors.text : colors.muted, fontWeight: active ? "700" : "500" }}>
                {compound.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {selected.map((item) => {
        const def = catalog.find((row) => row.id === item.compoundId);
        if (!def) return null;
        return (
          <View key={item.compoundId} style={styles.field}>
            <MutedText>
              {def.name} ({doseUnitLabel(def.doseUnit)})
            </MutedText>
            <TextInput
              style={[
                styles.input,
                { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
              ]}
              value={String(item.dose)}
              onChangeText={(text) => updateDose(item.compoundId, text)}
              keyboardType="decimal-pad"
            />
            <MutedText style={{ fontSize: 12 }}>
              Typical: {def.recommended.min}–{def.recommended.max} ({def.recommended.typical} typical)
            </MutedText>
          </View>
        );
      })}
      {compounds.length > 0 ? (
        <MutedText style={{ fontSize: 12 }}>
          Saved stack:{" "}
          {compounds
            .map((item) => {
              const def = catalog.find((row) => row.id === item.compoundId);
              return def ? `${def.name} ${item.dose} ${doseUnitLabel(def.doseUnit)}` : null;
            })
            .filter(Boolean)
            .join(" · ") || "None"}
        </MutedText>
      ) : null}
    </View>
  );
}

export default function PedTrackerScreen() {
  const colors = useColors();
  const [tab, setTab] = useState<TabKey>("log");
  const [catalog, setCatalog] = useState<PedCompoundDefinition[]>([]);
  const [date, setDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [entry, setEntry] = useState<PedBloodworkEntry>(() => emptyPedEntry(""));
  const [history, setHistory] = useState<PedBloodworkEntry[]>([]);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const [compareResult, setCompareResult] = useState<PedCompareResult | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);

  const [planned, setPlanned] = useState<PedCompoundDose[]>([]);
  const [planPinsPerWeek, setPlanPinsPerWeek] = useState<number | null>(null);
  const [planBodyFatPercent, setPlanBodyFatPercent] = useState<number | null>(null);
  const [planResult, setPlanResult] = useState<PedPlanEstimate | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isEditing = entry.id != null;
  const entryAlerts = useMemo(() => {
    const canonical = convertHormonesToCanonical(entry.hormones, entry.hormoneUnits ?? {});
    return softAlertsForEntry({ hormones: canonical, compounds: entry.compounds });
  }, [entry.compounds, entry.hormoneUnits, entry.hormones]);

  const planEstimateRows = useMemo(() => {
    if (!planResult) return [];
    return HORMONE_FIELDS.map(({ key, label }) => {
      const estimate = planResult.estimates[key];
      if (estimate.value == null) return null;
      return {
        key,
        label,
        unit: estimate.unit,
        value: estimate.value,
        referenceLabel: formatReferenceRange(key),
        rangeStatus: classifyHormoneValue(
          key,
          estimate.value,
          planResult.scenario.plannedCompounds
        ),
        confidence: estimate.confidence,
      };
    }).filter((row): row is NonNullable<typeof row> => row != null);
  }, [planResult]);

  const planAlerts = useMemo(() => {
    if (!planResult) return [];
    const hormones = { ...EMPTY_HORMONES };
    for (const { key } of HORMONE_FIELDS) {
      hormones[key] = planResult.estimates[key].value;
    }
    return softAlertsForEntry({ hormones, compounds: planResult.scenario.plannedCompounds });
  }, [planResult]);

  const compareOptions = useMemo(
    () =>
      history
        .filter((row) => row.id)
        .map((row) => ({ value: row.id as string, label: entryDisplayTitle(row) })),
    [history]
  );

  const loadCatalog = useCallback(async () => {
    const data = await apiFetch<{ compounds: PedCompoundDefinition[] }>("/ped-tracker.php/compounds");
    setCatalog(data.compounds || []);
  }, []);

  const resetFormForNew = useCallback((dateStr: string) => {
    setDate(dateStr);
    setEntry(emptyPedEntry(dateStr));
    setIsDirty(false);
  }, []);

  const loadHistory = useCallback(async () => {
    const data = await apiFetch<{ entries: PedBloodworkEntry[] }>("/ped-tracker.php");
    const entries = data.entries || [];
    setHistory(entries);
    return entries;
  }, []);

  const bootstrap = useCallback(async () => {
    const today = await DevDate.todayISO();
    setMaxDate(today);
    await loadCatalog();
    await loadHistory();
    resetFormForNew(today);
  }, [loadCatalog, loadHistory, resetFormForNew]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      bootstrap()
        .catch((err) => {
          setHint(err instanceof Error ? err.message : "Could not load PED tracker.");
          setHintError(true);
        })
        .finally(() => setLoading(false));
    }, [bootstrap])
  );

  useEffect(() => {
    const ids = compareOptions.map((row) => row.value);
    if (ids.length >= 2) {
      setCompareA((prevA) => {
        const nextA = prevA && ids.includes(prevA) ? prevA : ids[0];
        setCompareB((prevB) => {
          if (prevB && ids.includes(prevB) && prevB !== nextA) return prevB;
          return ids.find((id) => id !== nextA) ?? ids[1];
        });
        return nextA;
      });
    } else if (ids.length === 1) {
      setCompareA(ids[0]);
      setCompareB(ids[0]);
    } else {
      setCompareA("");
      setCompareB("");
    }
  }, [compareOptions]);

  useEffect(() => {
    if (tab !== "plan" || planned.length > 0) return;
    const latestWithCompounds = history.find((row) => row.compounds.length > 0);
    if (latestWithCompounds) {
      setPlanned(latestWithCompounds.compounds);
      setPlanPinsPerWeek(latestWithCompounds.pinsPerWeek);
      setPlanBodyFatPercent(latestWithCompounds.bodyFatPercent);
    }
  }, [history, planned.length, tab]);

  const save = useCallback(async () => {
    if (!date || saving) return;
    setSaving(true);
    try {
      const body = buildSaveBody(entry, date);
      if (entry.id) {
        await apiFetch(`/ped-tracker.php?id=${encodeURIComponent(entry.id)}`, {
          method: "PUT",
          body,
        });
        setHint("Bloodwork updated.");
      } else {
        await apiFetch("/ped-tracker.php", {
          method: "POST",
          body,
        });
        setHint("Bloodwork saved.");
      }
      setHintError(false);
      setIsDirty(false);
      const today = await DevDate.todayISO();
      await loadHistory();
      resetFormForNew(today);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save.");
      setHintError(true);
    } finally {
      setSaving(false);
    }
  }, [date, entry, loadHistory, resetFormForNew, saving]);

  const handleDelete = useCallback(() => {
    if (!entry.id || deleting) return;
    const label = entry.entryName?.trim() || entry.date;
    confirmAction(
      "Delete bloodwork?",
      `Remove "${label}"? This cannot be undone.`,
      async () => {
        setDeleting(true);
        try {
          await apiFetch(`/ped-tracker.php?id=${encodeURIComponent(entry.id as string)}`, {
            method: "DELETE",
          });
          setIsDirty(false);
          setHint("Bloodwork deleted.");
          setHintError(false);
          setCompareResult(null);
          const entries = await loadHistory();
          const ids = entries.map((row) => row.id).filter(Boolean) as string[];
          setCompareA((prev) => (prev === entry.id || !ids.includes(prev) ? ids[1] ?? ids[0] ?? "" : prev));
          setCompareB((prev) => (prev === entry.id || !ids.includes(prev) ? ids[0] ?? "" : prev));
          const today = await DevDate.todayISO();
          resetFormForNew(today);
        } catch (err) {
          setHint(err instanceof Error ? err.message : "Could not delete bloodwork.");
          setHintError(true);
        } finally {
          setDeleting(false);
        }
      },
      { confirmLabel: "Delete" }
    );
  }, [deleting, entry.date, entry.entryName, entry.id, loadHistory, resetFormForNew]);

  const openEntryForEdit = useCallback(
    (row: PedBloodworkEntry) => {
      const apply = () => {
        setDate(row.date);
        setEntry(normalizeEntryForDisplay(row));
        setIsDirty(false);
        setHint("");
        setHintError(false);
      };
      if (isDirty) {
        confirmAction(
          "Unsaved changes",
          "Discard unsaved changes and load this bloodwork entry?",
          apply,
          { confirmLabel: "Load entry" }
        );
        return;
      }
      apply();
    },
    [isDirty]
  );

  const handleDateChange = (next: string) => {
    if (!next || next === date) return;
    setDate(next);
    setEntry((prev) => ({ ...prev, date: next }));
    markDirty();
  };

  const handleNewEntry = () => {
    const startNew = async () => {
      const today = await DevDate.todayISO();
      resetFormForNew(today);
      setHint("");
      setHintError(false);
    };
    if (isDirty) {
      confirmAction(
        "Unsaved changes",
        "Discard unsaved changes and start a new bloodwork entry?",
        () => {
          void startNew();
        },
        { confirmLabel: "Start new" }
      );
      return;
    }
    void startNew();
  };

  const markDirty = () => setIsDirty(true);

  const updateHormone = (key: PedHormoneKey, value: number | null) => {
    markDirty();
    setEntry((prev) => ({
      ...prev,
      hormones: { ...prev.hormones, [key]: value },
    }));
  };

  const updateHormoneUnit = (key: PedHormoneKey, unit: string) => {
    markDirty();
    setEntry((prev) => ({
      ...prev,
      hormoneUnits: { ...prev.hormoneUnits, [key]: unit },
    }));
  };

  const updateEntryField = <K extends keyof PedBloodworkEntry>(key: K, value: PedBloodworkEntry[K]) => {
    markDirty();
    setEntry((prev) => ({ ...prev, [key]: value }));
  };

  const handlePickPhoto = async () => {
    try {
      const dataUrl = await pickImageDataUrl();
      if (!dataUrl) return;
      updateEntryField("bloodworkPhoto", dataUrl);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not attach photo.");
      setHintError(true);
    }
  };

  const runCompare = async () => {
    if (!compareA || !compareB || compareA === compareB) {
      setHint("Choose two different bloodwork entries.");
      setHintError(true);
      return;
    }
    setCompareLoading(true);
    try {
      const data = await apiFetch<PedCompareResult>(
        `/ped-tracker.php/compare?idA=${encodeURIComponent(compareA)}&idB=${encodeURIComponent(compareB)}`
      );
      setCompareResult(data);
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not compare bloodwork.");
      setHintError(true);
    } finally {
      setCompareLoading(false);
    }
  };

  const runPlan = async () => {
    if (!planned.length) {
      setHint("Select at least one compound to estimate bloodwork.");
      setHintError(true);
      return;
    }
    setPlanLoading(true);
    try {
      const data = await apiFetch<PedPlanEstimate>("/ped-tracker.php/plan", {
        method: "POST",
        body: {
          plannedCompounds: planned,
          pinsPerWeek: planPinsPerWeek,
          bodyFatPercent: planBodyFatPercent,
        },
      });
      setPlanResult(data);
      setHint("");
      setHintError(false);
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not generate plan.");
      setHintError(true);
    } finally {
      setPlanLoading(false);
    }
  };

  return (
    <Screen>
      <AppHeader
        title="PED Tracker"
        subtitle="Bloodwork, comparisons, and cycle planning"
        back
      />

      <Card>
        <View
          style={[
            styles.segmented,
            { backgroundColor: colors.inputBg, borderColor: colors.border },
          ]}
        >
          <TabSegment label="Log" selected={tab === "log"} onPress={() => setTab("log")} position="left" />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <TabSegment
            label="Compare"
            selected={tab === "compare"}
            onPress={() => setTab("compare")}
            position="middle"
          />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <TabSegment label="Plan" selected={tab === "plan"} onPress={() => setTab("plan")} position="right" />
        </View>
        <MutedText style={{ marginTop: 10, fontSize: 12 }}>
          Educational tracking only — not medical advice. Work with a physician for labs and dosing.
        </MutedText>
      </Card>

      {tab === "log" ? (
        <>
          <Card>
            <SectionTitle style={{ marginBottom: 8 }}>
              {isEditing ? "Edit bloodwork" : "New bloodwork"}
            </SectionTitle>
            <MutedText style={{ marginBottom: 8 }}>
              Fill in your results and save. Each save creates a new entry unless you loaded one from History to edit.
            </MutedText>
            <CheckInDateField value={date} maxDate={maxDate} onChange={handleDateChange} />

            <View style={styles.field}>
              <MutedText>Blood test name</MutedText>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
                value={entry.entryName ?? ""}
                onChangeText={(text) => updateEntryField("entryName", text || null)}
                placeholder="e.g. Natural, 150mg Test"
                placeholderTextColor={colors.muted}
              />
            </View>

            <View style={styles.field}>
              <MutedText>Lab name</MutedText>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
                value={entry.labName ?? ""}
                onChangeText={(text) => updateEntryField("labName", text || null)}
                placeholder="Optional"
                placeholderTextColor={colors.muted}
              />
            </View>

            {HORMONE_FIELDS.map(({ key, label }) => {
              const unit = resolveHormoneUnit(key, entry.hormoneUnits?.[key]);
              return (
                <HormoneField
                  key={key}
                  hormoneKey={key}
                  label={label}
                  unit={unit}
                  unitOptions={HORMONE_UNIT_CONFIG[key].options.map((option) => ({
                    id: option.id,
                    label: option.label,
                  }))}
                  value={entry.hormones[key]}
                  onChangeValue={(value) => updateHormone(key, value)}
                  onChangeUnit={(nextUnit) => updateHormoneUnit(key, nextUnit)}
                />
              );
            })}

            <View style={styles.field}>
              <MutedText>Estimated body fat (%)</MutedText>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
                value={entry.bodyFatPercent != null ? String(entry.bodyFatPercent) : ""}
                onChangeText={(text) => {
                  const trimmed = text.trim();
                  if (!trimmed) {
                    updateEntryField("bodyFatPercent", null);
                    return;
                  }
                  const n = Number(trimmed.replace(",", "."));
                  updateEntryField(
                    "bodyFatPercent",
                    Number.isFinite(n) && n >= 3 && n <= 60 ? Math.round(n * 10) / 10 : null
                  );
                }}
                keyboardType="decimal-pad"
                placeholder="Optional"
                placeholderTextColor={colors.muted}
              />
            </View>

            <View style={styles.field}>
              <MutedText>Pinning frequency (pins per week)</MutedText>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
                value={entry.pinsPerWeek != null ? String(entry.pinsPerWeek) : ""}
                onChangeText={(text) => {
                  const trimmed = text.trim();
                  if (!trimmed) {
                    updateEntryField("pinsPerWeek", null);
                    return;
                  }
                  const n = Math.trunc(Number(trimmed));
                  updateEntryField(
                    "pinsPerWeek",
                    Number.isFinite(n) && n >= 0 && n <= 21 ? n : null
                  );
                }}
                keyboardType="number-pad"
                placeholder="Optional"
                placeholderTextColor={colors.muted}
              />
            </View>

            <SectionTitle style={{ marginTop: 16, marginBottom: 8 }}>Current compounds</SectionTitle>
            <CompoundEditor
              compounds={entry.compounds}
              catalog={catalog}
              selected={entry.compounds}
              onChangeSelected={(next) => updateEntryField("compounds", next)}
            />

            <View style={[styles.field, { marginTop: 12 }]}>
              <MutedText>Bloodwork photo</MutedText>
              {entry.bloodworkPhoto ? (
                <Image source={{ uri: entry.bloodworkPhoto }} style={styles.photo} resizeMode="contain" />
              ) : null}
              <GhostButton title={entry.bloodworkPhoto ? "Replace photo" : "Upload bloodwork"} onPress={() => void handlePickPhoto()} />
            </View>

            <View style={styles.field}>
              <MutedText>Notes</MutedText>
              <TextInput
                style={[
                  styles.input,
                  styles.notesInput,
                  { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
                value={entry.notes ?? ""}
                onChangeText={(text) => updateEntryField("notes", text || null)}
                placeholder="Symptoms, AI use, training phase, etc."
                placeholderTextColor={colors.muted}
                multiline
              />
            </View>

            <PrimaryButton
              title={
                saving
                  ? "Saving…"
                  : isEditing
                    ? "Update bloodwork"
                    : "Save bloodwork"
              }
              onPress={() => void save()}
              loading={saving}
              disabled={!date}
              style={{ marginTop: 12 }}
            />
            <GhostButton
              title="New bloodwork"
              onPress={() => void handleNewEntry()}
              style={{ marginTop: 10 }}
            />
            {isDirty ? (
              <MutedText style={{ marginTop: 8 }}>Unsaved changes</MutedText>
            ) : null}

            {entryAlerts.length > 0 ? (
              <SoftAlertsPanel alerts={entryAlerts} title="Lab notes" />
            ) : null}

            {isEditing ? (
              <GhostButton
                title={deleting ? "Deleting…" : "Delete bloodwork"}
                onPress={() => handleDelete()}
                disabled={deleting}
                style={{ marginTop: 12, borderColor: colors.error }}
                textStyle={{ color: colors.error }}
              />
            ) : null}

            {hint ? <MutedText error={hintError} style={{ marginTop: 8 }}>{hint}</MutedText> : null}
          </Card>

          <Card>
            <SectionTitle style={{ marginBottom: 8 }}>History</SectionTitle>
            <MutedText style={{ marginBottom: 8 }}>Tap an entry below to edit it.</MutedText>
            {loading ? (
              <MutedText>Loading…</MutedText>
            ) : history.length === 0 ? (
              <MutedText>No bloodwork logged yet.</MutedText>
            ) : (
              history.map((row) => {
                const rowAlerts = softAlertsForEntry(row);
                const cautionCount = rowAlerts.filter((alert) => alert.level === "caution").length;
                return (
                <Pressable
                  key={row.id ?? row.date}
                  onPress={() => openEntryForEdit(row)}
                  style={({ pressed }) => [
                    styles.historyRow,
                    {
                      opacity: pressed ? 0.8 : 1,
                      borderBottomColor: colors.border,
                      backgroundColor:
                        row.id && row.id === entry.id ? colors.pillBg : "transparent",
                    },
                  ]}
                >
                  <Text style={{ color: colors.text, fontWeight: "600" }}>
                    {entryDisplayTitle(row)}
                  </Text>
                  <MutedText>
                    T: {formatStoredHormone(row, "totalTestosterone")} · E2:{" "}
                    {formatStoredHormone(row, "estradiol")}
                    {row.bodyFatPercent != null ? ` · BF ${row.bodyFatPercent}%` : ""}
                  </MutedText>
                  {cautionCount > 0 ? (
                    <MutedText error style={{ fontSize: 12 }}>
                      {cautionCount} marker{cautionCount === 1 ? "" : "s"} outside typical reference
                    </MutedText>
                  ) : null}
                  {row.compounds.length ? (
                    <MutedText style={{ fontSize: 12 }}>
                      {row.compounds.length} compound{row.compounds.length === 1 ? "" : "s"} logged
                    </MutedText>
                  ) : null}
                </Pressable>
              );
              })
            )}
          </Card>
        </>
      ) : null}

      {tab === "compare" ? (
        <Card>
          <SectionTitle style={{ marginBottom: 8 }}>Compare bloodwork</SectionTitle>
          <MutedText style={{ marginBottom: 8 }}>
            Pick any two entries to see both results side by side and the difference between them.
          </MutedText>
          {history.length < 2 ? (
            <MutedText>Log at least two bloodwork entries to compare.</MutedText>
          ) : (
            <>
              <ComparePickerRow
                label="Bloodwork 1"
                value={compareA}
                options={compareOptions}
                onChange={setCompareA}
              />
              <ComparePickerRow
                label="Bloodwork 2"
                value={compareB}
                options={compareOptions}
                onChange={setCompareB}
              />
              <PrimaryButton title="Compare" onPress={() => void runCompare()} loading={compareLoading} style={{ marginTop: 12 }} />

              {compareResult ? (
                <View style={{ marginTop: 16, gap: 12 }}>
                  <View style={[styles.compareSummaryRow, { borderColor: colors.border }]}>
                    <View style={styles.compareSummaryCol}>
                      <MutedText style={{ fontSize: 12 }}>Bloodwork 1</MutedText>
                      <Text style={{ color: colors.text, fontWeight: "600" }}>{compareResult.entryA.title}</Text>
                      <MutedText style={{ fontSize: 12 }}>{compareResult.entryA.compoundsLabel}</MutedText>
                      {compareResult.entryA.bodyFatPercent != null ? (
                        <MutedText style={{ fontSize: 12 }}>
                          Body fat: {compareResult.entryA.bodyFatPercent}%
                        </MutedText>
                      ) : null}
                    </View>
                    <View style={styles.compareSummaryCol}>
                      <MutedText style={{ fontSize: 12 }}>Bloodwork 2</MutedText>
                      <Text style={{ color: colors.text, fontWeight: "600" }}>{compareResult.entryB.title}</Text>
                      <MutedText style={{ fontSize: 12 }}>{compareResult.entryB.compoundsLabel}</MutedText>
                      {compareResult.entryB.bodyFatPercent != null ? (
                        <MutedText style={{ fontSize: 12 }}>
                          Body fat: {compareResult.entryB.bodyFatPercent}%
                        </MutedText>
                      ) : null}
                    </View>
                  </View>

                  {compareResult.bodyFatDelta != null ? (
                    <MutedText>
                      Body fat difference (2 − 1): {formatDelta(compareResult.bodyFatDelta)}%
                    </MutedText>
                  ) : null}

                  <CompareSideBySideTable
                    entryALabel={compareResult.entryA.title}
                    entryBLabel={compareResult.entryB.title}
                    rows={compareResult.hormoneDiffs.map((row) => ({
                      key: row.key,
                      label: row.label,
                      unit: row.unit,
                      valueA: row.valueA,
                      valueB: row.valueB,
                      delta: row.delta,
                      percentDelta: row.percentDelta,
                      referenceLabel: row.referenceLabel,
                      rangeA: row.rangeA,
                      rangeB: row.rangeB,
                    }))}
                  />

                  {compareResult.alerts?.length ? (
                    <SoftAlertsPanel alerts={compareResult.alerts} title="Insights" />
                  ) : null}
                </View>
              ) : null}
            </>
          )}
          {hint && tab === "compare" ? (
            <MutedText error={hintError} style={{ marginTop: 8 }}>
              {hint}
            </MutedText>
          ) : null}
        </Card>
      ) : null}

      {tab === "plan" ? (
        <>
          <Card>
            <SectionTitle style={{ marginBottom: 8 }}>Cycle planner</SectionTitle>
            <MutedText style={{ marginBottom: 10 }}>
              Enter your planned stack and context. Estimates use patterns from your on-cycle bloodwork
              (compounds, doses, pin frequency, body fat) — not a comparison to natural labs.
            </MutedText>
            <CompoundEditor
              compounds={[]}
              catalog={catalog}
              selected={planned}
              onChangeSelected={setPlanned}
            />

            <View style={styles.field}>
              <MutedText>Pinning frequency (pins per week)</MutedText>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
                value={planPinsPerWeek != null ? String(planPinsPerWeek) : ""}
                onChangeText={(text) => {
                  const trimmed = text.trim();
                  if (!trimmed) {
                    setPlanPinsPerWeek(null);
                    return;
                  }
                  const n = Math.trunc(Number(trimmed));
                  setPlanPinsPerWeek(Number.isFinite(n) && n >= 0 && n <= 21 ? n : null);
                }}
                keyboardType="number-pad"
                placeholder="Optional — used for pattern matching"
                placeholderTextColor={colors.muted}
              />
            </View>

            <View style={styles.field}>
              <MutedText>Estimated body fat (%)</MutedText>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
                value={planBodyFatPercent != null ? String(planBodyFatPercent) : ""}
                onChangeText={(text) => {
                  const trimmed = text.trim();
                  if (!trimmed) {
                    setPlanBodyFatPercent(null);
                    return;
                  }
                  const n = Number(trimmed.replace(",", "."));
                  setPlanBodyFatPercent(
                    Number.isFinite(n) && n >= 3 && n <= 60 ? Math.round(n * 10) / 10 : null
                  );
                }}
                keyboardType="decimal-pad"
                placeholder="Optional — used for pattern matching"
                placeholderTextColor={colors.muted}
              />
            </View>

            <PrimaryButton
              title="Estimate bloodwork"
              onPress={() => void runPlan()}
              loading={planLoading}
              style={{ marginTop: 12 }}
            />
          </Card>

          {planResult ? (
            <>
              <Card>
                <SectionTitle style={{ marginBottom: 8 }}>Your response profile</SectionTitle>
                <MutedText>
                  Analyzed {planResult.entriesAnalyzed} entries · {planResult.compoundEntriesUsed} on-cycle
                  {planResult.patternMatchesUsed > 0
                    ? ` · up to ${planResult.patternMatchesUsed} similar patterns per marker`
                    : ""}
                </MutedText>
                <MutedText style={{ marginTop: 6, fontSize: 12 }}>
                  Planned: {formatPlannedStack(planResult.scenario.plannedCompounds, catalog)}
                  {planResult.scenario.pinsPerWeek != null
                    ? ` · ${planResult.scenario.pinsPerWeek} pins/week`
                    : ""}
                  {planResult.scenario.bodyFatPercent != null
                    ? ` · ${planResult.scenario.bodyFatPercent}% body fat`
                    : ""}
                </MutedText>
                {planResult.responseInsights.length === 0 ? (
                  <MutedText style={{ marginTop: 8 }}>
                    Log more on-cycle bloodwork (with compounds and context) to sharpen personal response rates.
                  </MutedText>
                ) : (
                  planResult.responseInsights.map((insight) => (
                    <View
                      key={`${insight.compoundId}-${insight.hormoneKey}`}
                      style={[styles.compareRow, { borderBottomColor: colors.border }]}
                    >
                      <Text style={{ color: colors.text, fontWeight: "600" }}>
                        {insight.compoundName} → {insight.hormoneLabel}
                      </Text>
                      <MutedText style={{ fontSize: 12 }}>
                        {insight.perUnitEffect != null
                          ? `${formatDelta(insight.perUnitEffect)} ${insight.unit} per ${insight.doseUnit}`
                          : "No clear trend yet"}
                        {insight.samples > 0 ? ` · ${insight.samples} sample${insight.samples === 1 ? "" : "s"}` : ""}
                        {insight.source === "personal" ? " · from your logs" : " · typical response"}
                      </MutedText>
                    </View>
                  ))
                )}
              </Card>

              <Card>
                <SectionTitle style={{ marginBottom: 8 }}>Estimated bloodwork</SectionTitle>
                <MutedText style={{ marginBottom: 8 }}>
                  Absolute lab estimates from your logged on-cycle patterns. Reference ranges shown for context.
                </MutedText>

                {planResult.recommendations.length > 0 ? (
                  <View style={{ gap: 6, marginBottom: 12 }}>
                    {planResult.recommendations.map((rec) => (
                      <View key={rec.compoundId}>
                        <MutedText style={{ fontSize: 12 }}>
                          {rec.name}: {rec.plannedDose}
                          {rec.withinRange
                            ? ` (typical ${rec.recommended.min}–${rec.recommended.max})`
                            : ""}
                        </MutedText>
                        {!rec.withinRange ? (
                          <Text style={{ color: colors.error, fontWeight: "600", fontSize: 12 }}>
                            Outside typical {rec.recommended.min}–{rec.recommended.max}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : null}

                <EstimatedLabsTable rows={planEstimateRows} />

                {planAlerts.length > 0 ? (
                  <View style={{ marginTop: 12 }}>
                    <SoftAlertsPanel alerts={planAlerts} title="Estimated lab notes" />
                  </View>
                ) : null}

                {planResult.warnings.map((warning) => (
                  <MutedText key={warning} style={{ marginTop: 8 }}>
                    {warning}
                  </MutedText>
                ))}

                <MutedText style={{ marginTop: 12, fontSize: 12 }}>{planResult.disclaimer}</MutedText>
              </Card>
            </>
          ) : null}

          {hint && tab === "plan" ? (
            <Card>
              <MutedText error={hintError}>{hint}</MutedText>
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  segmented: {
    flexDirection: "row",
    alignItems: "stretch",
    borderWidth: 1,
    borderRadius: 10,
    padding: 3,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  segmentLeft: {},
  segmentRight: {},
  segmentLabel: { fontSize: 14 },
  divider: { width: 1, marginVertical: 6 },
  field: { gap: 6, marginTop: 12 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
  },
  notesInput: {
    minHeight: 88,
    textAlignVertical: "top",
  },
  chipRow: { gap: 8, paddingVertical: 4 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  photo: {
    width: "100%",
    height: 220,
    borderRadius: 12,
    backgroundColor: "#111",
  },
  historyRow: {
    gap: 4,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  compareRow: {
    gap: 4,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  compareSummaryRow: {
    flexDirection: "row",
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  compareSummaryCol: {
    flex: 1,
    gap: 4,
  },
  compareTable: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  compareTableHeader: {
    backgroundColor: "rgba(127,127,127,0.08)",
  },
  compareTableRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingHorizontal: 8,
    gap: 6,
  },
  compareCellMarker: {
    flex: 1.2,
    fontSize: 13,
  },
  compareCell: {
    flex: 1,
    fontSize: 12,
  },
  compareCellWide: {
    flex: 1.3,
  },
  compareCellStatus: {
    flex: 0.7,
    alignItems: "flex-end",
  },
  compareCellDelta: {
    flex: 0.9,
    fontSize: 12,
    textAlign: "right",
  },
  alertsPanel: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  alertRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
});
