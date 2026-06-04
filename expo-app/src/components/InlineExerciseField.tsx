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
  apiExerciseFromResponse,
  formatExerciseMeta,
  hitKey,
  hitToExercise,
  isCatalogExerciseHit,
  searchExercises,
  submitExerciseForApproval,
  type ExerciseSearchHit,
} from "../lib/exerciseSearch";
import type { Exercise } from "../lib/workout";
import { MutedText } from "./MutedText";
import { PrimaryButton } from "./PrimaryButton";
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
  const [adding, setAdding] = useState(false);
  const [hint, setHint] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    if (active) setQuery(exerciseName);
  }, [active, exerciseName]);

  useEffect(() => {
    if (!active) {
      setResults([]);
      setLoading(false);
      setHint("");
      setError("");
      return;
    }

    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      setHint("");
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchExercises(q);
        if (id !== requestId.current) return;
        setResults(data.results);
        setHint(
          data.results.length === 0 ? "Not in database — add it with the button below." : ""
        );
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

  const addByName = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setError("Enter an exercise name.");
      return;
    }
    setAdding(true);
    setError("");
    try {
      const data = await submitExerciseForApproval({
        name: trimmed,
        muscleGroup: "other",
      });
      const exercise = apiExerciseFromResponse(data.exercise);
      if (exercise) {
        onSelect(exercise);
        onClose();
      } else {
        setHint(data.message ?? "Exercise added.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add exercise.");
    } finally {
      setAdding(false);
    }
  }, [onClose, onSelect, query]);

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
  const canAddByName = q.length >= 1;

  return (
    <View style={styles.editor}>
      <TextInput
        value={query}
        onChangeText={(t) => {
          setQuery(t);
          setError("");
        }}
        autoFocus
        placeholder="Exercise name — search or add new"
        placeholderTextColor={colors.muted}
        autoCapitalize="words"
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
      {error ? <MutedText error>{error}</MutedText> : null}
      {canSearch && !loading && results.length > 0 ? (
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

      {canAddByName ? (
        <PrimaryButton
          title={adding ? "Adding…" : "Add exercise"}
          onPress={addByName}
          loading={adding}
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
});
