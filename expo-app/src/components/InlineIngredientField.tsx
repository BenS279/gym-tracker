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
  hitKey,
  hitToCatalogItem,
  isCatalogHit,
  searchFoods,
  type FoodSearchHit,
} from "../lib/foodSearch";
import type { IngredientCatalogItem } from "../lib/mealMacros";
import { ManualFoodSubmitForm } from "./ManualFoodSubmitForm";
import { MutedText } from "./MutedText";
import { useColors } from "../theme/ThemeContext";

interface InlineIngredientFieldProps {
  ingredientName: string;
  active: boolean;
  onActivate: () => void;
  onSelect: (ingredient: IngredientCatalogItem) => void;
  onClose: () => void;
  fontSize?: number;
}

export function InlineIngredientField({
  ingredientName,
  active,
  onActivate,
  onSelect,
  onClose,
  fontSize = 14,
}: InlineIngredientFieldProps) {
  const colors = useColors();
  const [query, setQuery] = useState(ingredientName);
  const [results, setResults] = useState<FoodSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [hint, setHint] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    if (active) setQuery(ingredientName);
  }, [active, ingredientName]);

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
        const data = await searchFoods(q);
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
    (hit: FoodSearchHit) => {
      if (!isCatalogHit(hit)) return;
      onSelect(hitToCatalogItem(hit));
      onClose();
    },
    [onClose, onSelect]
  );

  if (!active) {
    return (
      <Pressable
        onPress={onActivate}
        accessibilityRole="button"
        accessibilityLabel={`Change ingredient, ${ingredientName || "not set"}`}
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
          {ingredientName || "Tap to choose"}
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
        placeholder="Search food database…"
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
        <ManualFoodSubmitForm
          initialName={q}
          compact
          onCancel={() => setShowManual(false)}
          onSubmitted={(msg, ingredient) => {
            setHint(msg);
            setShowManual(false);
            if (ingredient) {
              onSelect(ingredient);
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
  nameText: { flex: 1, fontWeight: "500" },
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
    maxHeight: 140,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  resultRow: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  resultName: { fontSize: 13, fontWeight: "600" },
  manualBtn: { fontSize: 12, fontWeight: "700" },
});
