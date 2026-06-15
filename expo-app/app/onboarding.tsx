import { Redirect } from "expo-router";

/** Legacy route — interactive tour runs as an overlay on the main app. */
export default function OnboardingScreen() {
  return <Redirect href="/(tabs)" />;
}
