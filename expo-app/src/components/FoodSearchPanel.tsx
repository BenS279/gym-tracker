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
  formatFoodMacros,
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

interface FoodSearchPanelProps {
  onSelect?: (ingredient: IngredientCatalogItem) => void;
  onEditFood?: (foodId: number) => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  autoFocus?: boolean;
  /** Show manual submit when adding to meals */
  allowManualSubmit?: boolean;
}

export function FoodSearchPanel({
  onSelect,
  onEditFood,
  title = "Search foods",
  subtitle = "Search your food database. Can't find something? Submit it for admin approval.",
  compact = false,
  autoFocus = false,
  allowManualSubmit = Boolean(onSelect),
}: FoodSearchPanelProps) {
  const colors = useColors();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [hint, setHint] = useState("");
  const [hintError, setHintError] = useState(false);
  const [showManual, setShowManual] = useState(false);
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
      return;
    }

    const gen = ++requestGen.current;
    setLoading(true);
    setHintError(false);

    const timer = setTimeout(async () => {
      try {
        const data = await searchFoods(q);
        if (gen !== requestGen.current) return;

        setResults(data.results);
        setHintError(false);

        if (data.results.length === 0) {
          setHint("No matches in the food database.");
        } else {
          setHint(`${data.results.length} result${data.results.length === 1 ? "" : "s"} — best matches first`);
        }
      } catch (err) {
        if (gen !== requestGen.current) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setResults([]);
        setHint(err instanceof Error ? err.message : "Could not search foods.");
        setHintError(true);
      } finally {
        if (gen === requestGen.current) {
          setLoading(false);
        }
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  const pickIngredient = useCallback(
    (hit: FoodSearchHit) => {
      if (!onSelect || !isCatalogHit(hit)) return;
      onSelect(hitToCatalogItem(hit));
      setQuery("");
      setResults([]);
      setShowManual(false);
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
        pickIngredient(hit);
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
      <MutedText style={styles.subtitle}>{subtitle}</MutedText>

      <TextInput
        value={query}
        onChangeText={(q) => {
          setQuery(q);
          setShowManual(false);
        }}
        placeholder="e.g. skimmed milk, chicken breast"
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
          <MutedText>{results.length > 0 ? "Updating…" : "Searching…"}</MutedText>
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
        >
          {results.map((food) => (
            <Pressable
              key={hitKey(food)}
              onPress={() => handlePress(food)}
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
              {selectMode ? (
                <Text style={[styles.useText, { color: colors.accent }]}>Use</Text>
              ) : onEditFood ? (
                <Text style={[styles.useText, { color: colors.accent }]}>Edit</Text>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {hint ? <MutedText error={hintError}>{hint}</MutedText> : null}

      {allowManualSubmit && isActiveSearch && results.length === 0 && !loading ? (
        showManual ? (
          <ManualFoodSubmitForm
            initialName={query.trim()}
            compact
            onCancel={() => setShowManual(false)}
            onSubmitted={(msg, ingredient) => {
              setHint(msg);
              setHintError(false);
              setShowManual(false);
              if (ingredient && onSelect) {
                onSelect(ingredient);
                setQuery("");
                setResults([]);
              }
            }}
          />
        ) : (
          <Pressable onPress={() => setShowManual(true)} style={styles.manualLink}>
            <Text style={[styles.manualLinkText, { color: colors.accent }]}>
              Can't find "{query.trim()}"? Add it manually
            </Text>
          </Pressable>
        )
      ) : null}

      {allowManualSubmit && !isActiveSearch ? (
        <Pressable onPress={() => setShowManual((v) => !v)} style={styles.manualLink}>
          <Text style={[styles.manualLinkText, { color: colors.accent }]}>
            {showManual ? "Hide manual add form" : "Add a new food manually"}
          </Text>
        </Pressable>
      ) : null}

      {allowManualSubmit && showManual && (!isActiveSearch || results.length > 0) ? (
        <ManualFoodSubmitForm
          initialName={query.trim()}
          compact
          onCancel={() => setShowManual(false)}
          onSubmitted={(msg, ingredient) => {
            setHint(msg);
            setHintError(false);
            setShowManual(false);
            if (ingredient && onSelect) {
              onSelect(ingredient);
              setQuery("");
              setResults([]);
            }
          }}
        />
      ) : null}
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
  useText: { fontSize: 12, fontWeight: "700" },
  manualLink: { paddingVertical: 6 },
  manualLinkText: { fontSize: 13, fontWeight: "700" },
});
