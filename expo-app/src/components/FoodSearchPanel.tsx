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
  formatFoodMacros,
  hitKey,
  hitToCatalogItem,
  isCatalogHit,
  needsImport,
  searchFoodsProgressive,
  sourceLabel,
  type FoodSearchHit,
} from "../lib/foodSearch";
import type { IngredientCatalogItem } from "../lib/mealMacros";
import { MutedText } from "./MutedText";
import { useColors } from "../theme/ThemeContext";

interface FoodSearchPanelProps {
  onSelect?: (ingredient: IngredientCatalogItem) => void;
  onEditFood?: (foodId: number) => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  autoFocus?: boolean;
  /** Meal picker: CoFID + Open Food Facts; database screen: local catalog only. */
  variant?: "meal" | "database";
}

export function FoodSearchPanel({
  onSelect,
  onEditFood,
  title = "Search foods",
  subtitle,
  compact = false,
  autoFocus = false,
  variant = "database",
}: FoodSearchPanelProps) {
  const colors = useColors();
  const extended = variant === "meal";
  const defaultSubtitle = extended
    ? "Your foods appear first; more results load from CoFID and Open Food Facts."
    : "Searches your food database. Add new foods with + Add.";

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const requestId = useRef(0);

  const isActiveSearch = query.trim().length >= 2;
  const selectMode = Boolean(onSelect);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setHint("");
      setHintError(false);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    setHint("");

    const timer = setTimeout(async () => {
      try {
        const data = await searchFoodsProgressive(q, extended, {
          onLocalResults: (localHits) => {
            if (id !== requestId.current) return;
            setResults(localHits);
            setLoading(false);
            if (extended) setLoadingMore(true);
          },
          onExtendedResults: (merged) => {
            if (id !== requestId.current) return;
            setResults(merged);
          },
        });
        if (id !== requestId.current) return;

        setResults(data.results);
        setHintError(false);
        if (data.results.length === 0) {
          setHint(
            extended
              ? "No matches. Try a simpler name or add the food manually in Food database."
              : "No matches. Add the food manually with + Add."
          );
        } else if (data.offSkipped && extended) {
          setHint("Showing local matches. Branded search timed out — try a more specific name.");
        } else {
          setHint("");
        }
      } catch (err) {
        if (id !== requestId.current) return;
        setResults([]);
        setHint(err instanceof Error ? err.message : "Could not search foods.");
        setHintError(true);
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, extended]);

  const pickIngredient = useCallback(
    async (hit: FoodSearchHit) => {
      if (!onSelect) return;

      if (isCatalogHit(hit)) {
        onSelect(hitToCatalogItem(hit));
        setQuery("");
        setResults([]);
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
          setQuery("");
          setResults([]);
        } else {
          setHint("Could not load the food after import.");
          setHintError(true);
        }
      } catch (err) {
        setHint(err instanceof Error ? err.message : "Could not add food.");
        setHintError(true);
      } finally {
        setImportingKey(null);
      }
    },
    [onSelect]
  );

  const handlePress = useCallback(
    (hit: FoodSearchHit) => {
      if (isCatalogHit(hit) && onEditFood) {
        onEditFood(hit.id);
        return;
      }
      if (selectMode && onSelect) {
        void pickIngredient(hit);
      }
    },
    [onEditFood, onSelect, pickIngredient, selectMode]
  );

  return (
    <View
      style={[
        styles.panel,
        compact && styles.panelCompact,
        { borderColor: colors.border, backgroundColor: colors.ghostBg },
      ]}
    >
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <MutedText style={styles.subtitle}>{subtitle ?? defaultSubtitle}</MutedText>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={extended ? "e.g. chicken breast, coco pops" : "e.g. chicken breast, oats"}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        style={[
          styles.searchInput,
          { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
        ]}
      />

      {loading && results.length === 0 ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.accent} />
          <MutedText>Searching…</MutedText>
        </View>
      ) : null}

      {isActiveSearch && results.length > 0 ? (
        <ScrollView
          style={[
            styles.resultsScroll,
            { borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
        >
          {results.map((food) => {
            const key = hitKey(food);
            const busy = importingKey === key;
            return (
              <Pressable
                key={key}
                onPress={() => handlePress(food)}
                disabled={busy}
                style={({ pressed }) => [
                  styles.resultRow,
                  { borderBottomColor: colors.border },
                  pressed && { backgroundColor: colors.ghostBg },
                ]}
              >
                <View style={styles.resultMain}>
                  <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={2}>
                    {food.name}
                  </Text>
                  <Text style={[styles.resultMeta, { color: colors.muted }]} numberOfLines={1}>
                    {formatFoodMacros(food)}
                  </Text>
                </View>
                <View style={styles.resultAside}>
                  <View style={[styles.badge, { borderColor: colors.border }]}>
                    <Text style={[styles.badgeText, { color: colors.muted }]}>
                      {sourceLabel(food.source)}
                    </Text>
                  </View>
                  {busy ? (
                    <ActivityIndicator size="small" color={colors.accent} />
                  ) : isCatalogHit(food) && onEditFood ? (
                    <Text style={[styles.useText, { color: colors.accent }]}>Edit</Text>
                  ) : selectMode ? (
                    <Text style={[styles.useText, { color: colors.accent }]}>
                      {needsImport(food) ? "Add" : "Use"}
                    </Text>
                  ) : (
                    <Text style={[styles.useText, { color: colors.accent }]}>Edit</Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {loadingMore ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.accent} />
          <MutedText>Loading more foods from CoFID & Open Food Facts…</MutedText>
        </View>
      ) : null}

      {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  panelCompact: { marginTop: 0 },
  title: { fontSize: 14, fontWeight: "700" },
  subtitle: { fontSize: 12, lineHeight: 17 },
  searchInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    minHeight: 38,
  },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  resultsScroll: {
    maxHeight: 240,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  resultMain: { flex: 1, gap: 2, minWidth: 0 },
  resultName: { fontSize: 13, fontWeight: "600", lineHeight: 17 },
  resultMeta: { fontSize: 11, lineHeight: 14 },
  resultAside: { alignItems: "flex-end", gap: 4, flexShrink: 0 },
  badge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeText: { fontSize: 9, fontWeight: "700" },
  useText: { fontSize: 12, fontWeight: "700" },
});
