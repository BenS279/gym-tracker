import { Stack } from "expo-router";

export default function AdminDevLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#0f1419" },
      }}
    />
  );
}
