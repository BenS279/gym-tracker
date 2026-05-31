import React from "react";
import { FoodSearchPanel } from "../FoodSearchPanel";
import type { IngredientCatalogItem } from "../../lib/mealMacros";

interface UkFoodRegisterPanelProps {
  onEditFood: (foodId: number) => void;
  onImported?: (ingredient: IngredientCatalogItem) => void;
}

export function UkFoodRegisterPanel({ onEditFood, onImported }: UkFoodRegisterPanelProps) {
  return (
    <FoodSearchPanel
      variant="meal"
      onSelect={onImported}
      onEditFood={onEditFood}
      title="Search foods"
      subtitle="Your foods first, then CoFID and Open Food Facts. Tap Add to import a branded product."
    />
  );
}
