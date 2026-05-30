import { Stack } from "expo-router";

export default function SettingsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="app" />
      <Stack.Screen name="daily-tracking" />
      <Stack.Screen name="nutrition" />
      <Stack.Screen name="workouts" />
      <Stack.Screen name="advanced" />
    </Stack>
  );
}
