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
      onSelect={onImported}
      onEditFood={onEditFood}
      title="Search foods"
      subtitle="Search the food database. Submit a new food if you cannot find it."
      allowManualSubmit
    />
  );
}
