import { Stack } from "expo-router";

export default function WorkoutProgramsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="plan" />
      <Stack.Screen name="session" />
      <Stack.Screen name="log" />
      <Stack.Screen name="summary" />
    </Stack>
  );
}
