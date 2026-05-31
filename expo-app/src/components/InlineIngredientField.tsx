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
import { apiFetch } from "../api/client";
import {
  apiIngredientToCatalogItem,
  hitKey,
  hitToCatalogItem,
  isCatalogHit,
  needsImport,
  searchFoodsProgressive,
  type FoodSearchHit,
} from "../lib/foodSearch";
import type { IngredientCatalogItem } from "../lib/mealMacros";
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
  const [loadingMore, setLoadingMore] = useState(false);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    if (active) setQuery(ingredientName);
  }, [active, ingredientName]);

  useEffect(() => {
    if (!active) {
      setResults([]);
      setLoading(false);
      return;
    }

    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchFoodsProgressive(q, true, {
          onLocalResults: (localHits) => {
            if (id !== requestId.current) return;
            setResults(localHits);
            setLoading(false);
            setLoadingMore(true);
          },
          onExtendedResults: (merged) => {
            if (id !== requestId.current) return;
            setResults(merged);
          },
        });
        if (id !== requestId.current) return;
        setResults(data.results);
      } catch {
        if (id === requestId.current) setResults([]);
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [active, query]);

  const pickHit = useCallback(
    async (hit: FoodSearchHit) => {
      if (isCatalogHit(hit)) {
        onSelect(hitToCatalogItem(hit));
        onClose();
        return;
      }
      if (!needsImport(hit)) return;

      const key = hitKey(hit);
      setImportingKey(key);
      try {
        const data = await apiFetch<{ ingredient?: unknown }>("/ingredients.php/import", {
          method: "POST",
          body: { foodCode: hit.foodCode },
        });
        const ingredient = apiIngredientToCatalogItem(data.ingredient);
        if (ingredient) {
          onSelect(ingredient);
          onClose();
        }
      } finally {
        setImportingKey(null);
      }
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

  return (
    <View style={styles.editor}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        autoFocus
        placeholder="Type to search…"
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
      {loading || loadingMore ? (
        <ActivityIndicator size="small" color={colors.accent} style={styles.spinner} />
      ) : null}
      {results.length > 0 ? (
        <ScrollView
          style={[styles.results, { borderColor: colors.border, backgroundColor: colors.inputBg }]}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
        >
          {results.slice(0, 6).map((hit) => {
            const key = hitKey(hit);
            const busy = importingKey === key;
            return (
              <Pressable
                key={key}
                onPress={() => void pickHit(hit)}
                disabled={busy}
                style={({ pressed }) => [
                  styles.resultRow,
                  { borderBottomColor: colors.border },
                  pressed && { backgroundColor: colors.ghostBg },
                ]}
              >
                <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>
                  {hit.name}
                </Text>
                {busy ? <ActivityIndicator size="small" color={colors.accent} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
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
  editor: { flex: 1, minWidth: 0, gap: 4, zIndex: 2 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    minHeight: 36,
  },
  spinner: { alignSelf: "flex-start" },
  results: {
    maxHeight: 120,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  resultName: { flex: 1, fontSize: 13, fontWeight: "600" },
});
