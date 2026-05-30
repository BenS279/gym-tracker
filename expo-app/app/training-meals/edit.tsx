import { Redirect, useLocalSearchParams } from "expo-router";

/** Legacy URL — meal plans live at /nutrition-plans. */
export default function TrainingMealsEditRedirect() {
  const params = useLocalSearchParams<{ plan?: string }>();
  if (params.plan === "rest" || params.plan === "training") {
    return <Redirect href={{ pathname: "/nutrition-plans", params: { plan: params.plan } }} />;
  }
  return <Redirect href="/nutrition-plans" />;
}
