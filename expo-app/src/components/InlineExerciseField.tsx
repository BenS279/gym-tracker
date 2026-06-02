import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  formatExerciseMeta,
  hitKey,
  hitToExercise,
  isCatalogExerciseHit,
  searchExercises,
  type ExerciseSearchHit,
} from "../lib/exerciseSearch";
import type { Exercise } from "../lib/workout";
import { ManualExerciseSubmitForm } from "./ManualExerciseSubmitForm";
import { MutedText } from "./MutedText";
import { useColors } from "../theme/ThemeContext";

interface InlineExerciseFieldProps {
  exerciseName: string;
  active: boolean;
  onActivate: () => void;
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
  fontSize?: number;
}

export function InlineExerciseField({
  exerciseName,
  active,
  onActivate,
  onSelect,
  onClose,
  fontSize = 14,
}: InlineExerciseFieldProps) {
  const colors = useColors();
  const [query, setQuery] = useState(exerciseName);
  const [results, setResults] = useState<ExerciseSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [hint, setHint] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    if (active) setQuery(exerciseName);
  }, [active, exerciseName]);

  useEffect(() => {
    if (!active) {
      setResults([]);
      setLoading(false);
      setShowManual(false);
      setHint("");
      return;
    }

    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchExercises(q);
        if (id !== requestId.current) return;
        setResults(data.results);
        setHint(data.results.length === 0 ? "Not in database yet." : "");
      } catch {
        if (id === requestId.current) setResults([]);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [active, query]);

  const pickHit = useCallback(
    (hit: ExerciseSearchHit) => {
      if (!isCatalogExerciseHit(hit)) return;
      onSelect(hitToExercise(hit));
      onClose();
    },
    [onClose, onSelect]
  );

  if (!active) {
    return (
      <Pressable
        onPress={onActivate}
        accessibilityRole="button"
        accessibilityLabel={`Change exercise, ${exerciseName || "not set"}`}
        style={({ pressed }) => [
          styles.nameTap,
          {
            borderColor: colors.border,
            backgroundColor: pressed ? colors.ghostBg : colors.inputBg,
          },
        ]}
        hitSlop={4}
      >
        <Text
          style={[styles.nameText, { color: colors.text, fontSize }]}
          numberOfLines={2}
        >
          {exerciseName || "Tap to search exercises"}
        </Text>
        <Ionicons name="pencil" size={15} color={colors.accent} style={styles.editIcon} />
      </Pressable>
    );
  }

  const q = query.trim();
  const canSearch = q.length >= 2;

  return (
    <View style={styles.editor}>
      <TextInput
        value={query}
        onChangeText={(t) => {
          setQuery(t);
          setShowManual(false);
        }}
        autoFocus
        placeholder="Search exercise database…"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.inputBg,
            borderColor: colors.accent,
            fontSize,
          },
        ]}
      />
      {loading ? <ActivityIndicator size="small" color={colors.accent} style={styles.spinner} /> : null}
      {hint && !loading ? <MutedText>{hint}</MutedText> : null}
      {results.length > 0 ? (
        <ScrollView
          style={[styles.results, { borderColor: colors.border, backgroundColor: colors.inputBg }]}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
        >
          {results.slice(0, 8).map((hit) => (
            <Pressable
              key={hitKey(hit)}
              onPress={() => pickHit(hit)}
              style={({ pressed }) => [
                styles.resultRow,
                { borderBottomColor: colors.border },
                pressed && { backgroundColor: colors.ghostBg },
              ]}
            >
              <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>
                {hit.name}
              </Text>
              <MutedText style={styles.resultMeta}>{formatExerciseMeta(hit)}</MutedText>
              {hit.category.startsWith("Pending") ? (
                <MutedText style={styles.pending}>{hit.category}</MutedText>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {canSearch && !loading && results.length === 0 && !showManual ? (
        <Pressable onPress={() => setShowManual(true)}>
          <Text style={[styles.manualBtn, { color: colors.accent }]}>Add "{q}" manually</Text>
        </Pressable>
      ) : null}

      {showManual ? (
        <ManualExerciseSubmitForm
          initialName={q}
          compact
          onCancel={() => setShowManual(false)}
          onSubmitted={(msg, exercise) => {
            setHint(msg);
            setShowManual(false);
            if (exercise) {
              onSelect(exercise);
              onClose();
            }
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nameTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 6,
  },
  nameText: { flex: 1, fontWeight: "600" },
  editIcon: { flexShrink: 0, opacity: 0.95 },
  editor: { flex: 1, minWidth: 0, gap: 6, zIndex: 2 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    minHeight: 36,
  },
  spinner: { alignSelf: "flex-start" },
  results: {
    maxHeight: 180,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  resultRow: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  resultName: { fontSize: 13, fontWeight: "700" },
  resultMeta: { fontSize: 11 },
  pending: { fontSize: 11, fontStyle: "italic" },
  manualBtn: { fontSize: 12, fontWeight: "700" },
});
