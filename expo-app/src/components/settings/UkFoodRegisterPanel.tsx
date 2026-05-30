import React from "react";
import { FoodSearchPanel } from "../FoodSearchPanel";

interface UkFoodRegisterPanelProps {
  onEditFood: (foodId: number) => void;
}

export function UkFoodRegisterPanel({ onEditFood }: UkFoodRegisterPanelProps) {
  return (
    <FoodSearchPanel
      onEditFood={onEditFood}
      title="Search foods"
      subtitle="Your food database only. Use + Add to enter foods manually."
    />
  );
}
