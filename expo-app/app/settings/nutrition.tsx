import { Redirect } from "expo-router";

/** Nutrition settings removed from the client settings hub. */
export default function SettingsNutritionScreen() {
  return <Redirect href="/settings" />;
}
