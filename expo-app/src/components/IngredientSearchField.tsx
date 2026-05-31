import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { IngredientCatalogItem } from "../lib/mealMacros";
import { FoodSearchPanel } from "./FoodSearchPanel";
import { useColors } from "../theme/ThemeContext";

interface IngredientSearchFieldProps {
  catalog: IngredientCatalogItem[];
  ingredientId: number;
  onSelect: (ingredient: IngredientCatalogItem) => void;
  onCatalogChange?: (next: IngredientCatalogItem[]) => void;
  /** New row: show search immediately instead of a tap-to-open trigger. */
  pending?: boolean;
  autoFocus?: boolean;
  fullWidth?: boolean;
}

export function IngredientSearchField({
  catalog,
  ingredientId,
  onSelect,
  onCatalogChange,
  pending = false,
  autoFocus = false,
  fullWidth = false,
}: IngredientSearchFieldProps) {
  const colors = useColors();
  const [open, setOpen] = useState(pending);
  const current = catalog.find((item) => Number(item.id) === ingredientId);

  const handleSelect = (ingredient: IngredientCatalogItem) => {
    if (!ingredient?.name) {
      return;
    }
    const exists = catalog.some((item) => Number(item.id) === Number(ingredient.id));
    if (!exists && onCatalogChange) {
      onCatalogChange(
        [...catalog, ingredient].sort((a, b) =>
          (a.name ?? "").localeCompare(b.name ?? "", undefined, { sensitivity: "base" })
        )
      );
    }
    onSelect(ingredient);
    if (!pending) setOpen(false);
  };

  if (pending) {
    return (
      <View style={styles.wrapPending}>
        <FoodSearchPanel
          compact
          autoFocus={autoFocus}
          allowManualSubmit
          title="Search ingredient"
          subtitle="Search the food database, or add a food manually if it is missing."
          onSelect={handleSelect}
        />
      </View>
    );
  }

  return (
    <View style={fullWidth ? styles.wrapFull : styles.wrap}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => [
          styles.trigger,
          { borderColor: colors.border, backgroundColor: colors.inputBg, opacity: pressed ? 0.9 : 1 },
        ]}
      >
        <Text style={[styles.triggerText, { color: colors.text }]} numberOfLines={2}>
          {current?.name ?? "Choose ingredient"}
        </Text>
        <Text style={[styles.triggerAction, { color: colors.accent }]}>
          {open ? "Close" : "Search"}
        </Text>
      </Pressable>

      {open ? (
        <FoodSearchPanel
          compact
          allowManualSubmit
          title="Find ingredient"
          onSelect={handleSelect}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 200, gap: 8 },
  wrapFull: { flex: 1, minWidth: 0, gap: 8 },
  wrapPending: { flex: 1, minWidth: 280, maxWidth: 520, gap: 8 },
  trigger: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: "center",
    gap: 4,
  },
  triggerText: { fontSize: 13, fontWeight: "600" },
  triggerAction: { fontSize: 12, fontWeight: "700" },
});
