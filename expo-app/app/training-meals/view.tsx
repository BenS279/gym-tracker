import { Redirect } from "expo-router";

/** Legacy URL — meal plans live at /nutrition-plans. */
export default function TrainingMealsViewRedirect() {
  return <Redirect href="/nutrition-plans" />;
}
