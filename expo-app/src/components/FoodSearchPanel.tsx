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
  searchFoods,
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
  /** Meal picker: your foods + CoFID + Open Food Facts. Database screen: your foods only. */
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
    ? "Type a food name — your database appears first, then all matching branded and generic foods."
    : "Searches your food database. Add new foods with + Add.";

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [resultCount, setResultCount] = useState(0);
  const requestGen = useRef(0);

  const isActiveSearch = query.trim().length >= 2;
  const selectMode = Boolean(onSelect);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setHint("");
      setHintError(false);
      setLoading(false);
      setResultCount(0);
      return;
    }

    const gen = ++requestGen.current;
    setLoading(true);
    setHintError(false);

    const timer = setTimeout(async () => {
      try {
        const data = await searchFoods(q, extended);
        if (gen !== requestGen.current) return;

        setResults(data.results);
        setResultCount(data.resultCount ?? data.results.length);
        setHintError(false);

        if (data.results.length === 0) {
          setHint(
            extended
              ? "No matches yet. Try fewer words (e.g. \"kellogg squares\") or add the food manually."
              : "No matches in your database. Add the food with + Add."
          );
        } else if (data.offSkipped && extended) {
          setHint(
            `${data.results.length} results — branded search timed out; showing local matches.`
          );
        } else {
          setHint(
            extended
              ? `${data.results.length} result${data.results.length === 1 ? "" : "s"} — best matches first`
              : `${data.results.length} in your database`
          );
        }
      } catch (err) {
        if (gen !== requestGen.current) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setResults((prev) => (prev.length > 0 ? prev : []));
        setHint(err instanceof Error ? err.message : "Could not search foods.");
        setHintError(true);
      } finally {
        if (gen === requestGen.current) {
          setLoading(false);
        }
      }
    }, 280);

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
        placeholder={extended ? "e.g. kellogg squares, chicken breast" : "e.g. chicken breast, oats"}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        style={[
          styles.searchInput,
          { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border },
        ]}
      />

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.accent} />
          <MutedText>{results.length > 0 ? "Updating results…" : "Searching…"}</MutedText>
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
    maxHeight: 320,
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
