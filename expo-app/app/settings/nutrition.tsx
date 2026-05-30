import React from "react";
import { FoodDatabaseSection } from "../../src/components/settings/FoodDatabaseSection";
import { MealsLinksSection } from "../../src/components/settings/MealsLinksSection";
import { SupplementsEditorSection } from "../../src/components/settings/SupplementsEditorSection";
import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";

export default function SettingsNutritionScreen() {
  return (
    <SettingsSubScreen title="Nutrition">
      {(onSaved) => (
        <>
          <MealsLinksSection />
          <FoodDatabaseSection onSaved={onSaved} />
          <SupplementsEditorSection onSaved={onSaved} />
        </>
      )}
    </SettingsSubScreen>
  );
}
