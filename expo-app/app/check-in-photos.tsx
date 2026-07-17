import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { Screen } from "../../src/components/Screen";
import { SectionTitle } from "../../src/components/SectionTitle";
import {
  fetchWeeklyCheckInPhotos,
  formatWeekLabel,
  PHOTO_SLOT_KEYS,
  PHOTO_SLOT_LABELS,
  photoForEntry,
  type PhotoSlotKey,
  type WeeklyCheckInPhotoEntry,
} from "../../src/lib/weeklyCheckInPhotos";
import { useColors } from "../../src/theme/ThemeContext";

export default function CheckInPhotosScreen() {
  const colors = useColors();
  const [entries, setEntries] = useState<WeeklyCheckInPhotoEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [slot, setSlot] = useState<PhotoSlotKey>("photosFront");
  const [leftWeek, setLeftWeek] = useState("");
  const [rightWeek, setRightWeek] = useState("");
  const [compareMode, setCompareMode] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await fetchWeeklyCheckInPhotos();
      setEntries(list);
      if (list.length > 0) {
        setLeftWeek((prev) => prev || list[0].weekStart);
        setRightWeek((prev) => prev || (list[1]?.weekStart ?? list[0].weekStart));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load photos.");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const leftEntry = useMemo(
    () => entries.find((e) => e.weekStart === leftWeek) ?? null,
    [entries, leftWeek]
  );
  const rightEntry = useMemo(
    () => entries.find((e) => e.weekStart === rightWeek) ?? null,
    [entries, rightWeek]
  );

  const galleryEntries = useMemo(
    () => entries.filter((entry) => photoForEntry(entry, slot)),
    [entries, slot]
  );

  return (
    <Screen scroll>
      <AppHeader
        title="Check-in photos"
        subtitle="Progress photos from your weekly check-ins."
        back
      />

      <Card>
        <SectionTitle>Photo angle</SectionTitle>
        <View style={styles.slotRow}>
          {PHOTO_SLOT_KEYS.map((key) => (
            <Pressable
              key={key}
              onPress={() => setSlot(key)}
              style={[
                styles.slotBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: slot === key ? `${colors.accent}18` : colors.panel,
                },
              ]}
            >
              <Text
                style={[
                  styles.slotBtnText,
                  { color: slot === key ? colors.accent : colors.text },
                ]}
              >
                {PHOTO_SLOT_LABELS[key]}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      {loading ? (
        <Card style={styles.centered}>
          <ActivityIndicator color={colors.accent} />
        </Card>
      ) : error ? (
        <Card>
          <MutedText error>{error}</MutedText>
        </Card>
      ) : entries.length === 0 ? (
        <Card>
          <MutedText>
            No weekly check-in photos yet. Add front, side, and back photos on your weekly check-in.
          </MutedText>
        </Card>
      ) : (
        <>
          <Card>
            <View style={styles.sectionHeader}>
              <SectionTitle style={{ marginBottom: 0 }}>Compare weeks</SectionTitle>
              <Pressable onPress={() => setCompareMode((v) => !v)}>
                <Text style={[styles.toggleText, { color: colors.accent }]}>
                  {compareMode ? "Gallery view" : "Compare side by side"}
                </Text>
              </Pressable>
            </View>

            {compareMode ? (
              <>
                <View style={styles.pickerRow}>
                  <WeekPicker
                    label="Left"
                    value={leftWeek}
                    entries={entries}
                    onChange={setLeftWeek}
                  />
                  <WeekPicker
                    label="Right"
                    value={rightWeek}
                    entries={entries}
                    onChange={setRightWeek}
                  />
                </View>
                <View style={styles.compareRow}>
                  <ComparePane
                    label={formatWeekLabel(leftWeek)}
                    uri={photoForEntry(leftEntry, slot)}
                  />
                  <ComparePane
                    label={formatWeekLabel(rightWeek)}
                    uri={photoForEntry(rightEntry, slot)}
                  />
                </View>
              </>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
                {galleryEntries.map((entry) => {
                  const uri = photoForEntry(entry, slot);
                  if (!uri) return null;
                  return (
                    <View key={entry.weekStart} style={styles.galleryItem}>
                      <Image source={{ uri }} style={styles.galleryImage} resizeMode="cover" />
                      <Text style={[styles.galleryLabel, { color: colors.muted }]}>
                        {formatWeekLabel(entry.weekStart)}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </Card>

          <Card>
            <SectionTitle>All weeks</SectionTitle>
            {entries.map((entry) => {
              const count = PHOTO_SLOT_KEYS.filter((key) => photoForEntry(entry, key)).length;
              return (
                <Pressable
                  key={entry.weekStart}
                  onPress={() => {
                    setLeftWeek(entry.weekStart);
                    setCompareMode(true);
                  }}
                  style={[styles.weekRow, { borderBottomColor: colors.border }]}
                >
                  <View style={styles.weekCopy}>
                    <Text style={[styles.weekTitle, { color: colors.text }]}>
                      Week of {formatWeekLabel(entry.weekStart)}
                    </Text>
                    <MutedText>
                      {count} photo{count === 1 ? "" : "s"} uploaded
                    </MutedText>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>
              );
            })}
          </Card>
        </>
      )}
    </Screen>
  );
}

function WeekPicker({
  label,
  value,
  entries,
  onChange,
}: {
  label: string;
  value: string;
  entries: WeeklyCheckInPhotoEntry[];
  onChange: (week: string) => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.pickerBlock}>
      <Text style={[styles.pickerLabel, { color: colors.muted }]}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {entries.map((entry) => (
          <Pressable
            key={`${label}-${entry.weekStart}`}
            onPress={() => onChange(entry.weekStart)}
            style={[
              styles.weekChip,
              {
                borderColor: colors.border,
                backgroundColor: value === entry.weekStart ? `${colors.accent}18` : colors.panel,
              },
            ]}
          >
            <Text
              style={{
                color: value === entry.weekStart ? colors.accent : colors.text,
                fontWeight: "700",
                fontSize: 12,
              }}
            >
              {formatWeekLabel(entry.weekStart)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function ComparePane({ label, uri }: { label: string; uri: string | null }) {
  const colors = useColors();
  return (
    <View style={[styles.comparePane, { borderColor: colors.border, backgroundColor: colors.panel }]}>
      <Text style={[styles.compareLabel, { color: colors.muted }]}>{label}</Text>
      {uri ? (
        <Image source={{ uri }} style={styles.compareImage} resizeMode="cover" />
      ) : (
        <View style={styles.compareEmpty}>
          <MutedText>No photo</MutedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: "center", paddingVertical: 24 },
  slotRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  slotBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  slotBtnText: { fontSize: 13, fontWeight: "700" },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  toggleText: { fontSize: 13, fontWeight: "700" },
  pickerRow: { gap: 12, marginBottom: 12 },
  pickerBlock: { gap: 6 },
  pickerLabel: { fontSize: 12, fontWeight: "600" },
  weekChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
  },
  compareRow: {
    flexDirection: "row",
    gap: 10,
  },
  comparePane: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  compareLabel: {
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingTop: 8,
  },
  compareImage: {
    width: "100%",
    aspectRatio: 3 / 4,
    marginTop: 6,
  },
  compareEmpty: {
    aspectRatio: 3 / 4,
    alignItems: "center",
    justifyContent: "center",
  },
  gallery: { gap: 10, paddingVertical: 4 },
  galleryItem: { width: 140, gap: 6 },
  galleryImage: {
    width: 140,
    height: 186,
    borderRadius: 12,
  },
  galleryLabel: { fontSize: 11, textAlign: "center" },
  weekRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  weekCopy: { flex: 1, gap: 2 },
  weekTitle: { fontSize: 15, fontWeight: "700" },
});
