import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Platform, View } from "react-native";
import React, { useEffect, useMemo } from "react";
import { useFonts } from "expo-font";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { WebViewportSync } from "../src/components/WebViewportSync";
import { readWebSafeAreaInsets } from "../src/lib/webPwa";
import { PRESETS } from "../src/theme/colors";
import { AuthProvider, useAuth } from "../src/theme/AuthContext";
import { ThemeProvider, useTheme } from "../src/theme/ThemeContext";
import { UnitsProvider } from "../src/theme/UnitsContext";

function ThemedApp() {
  const { colors, settings } = useTheme();

  return (
    <>
      <StatusBar style={settings.mode === "light" ? "dark" : "light"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="check-in" />
        <Stack.Screen name="weekly-habits" />
        <Stack.Screen name="cardio-steps" />
        <Stack.Screen name="nutrition-plans" />
        <Stack.Screen name="training-meals/edit" />
        <Stack.Screen name="training-meals/view" />
        <Stack.Screen name="supplements" />
        <Stack.Screen name="coaching-roadmap" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="workout-programs" />
        <Stack.Screen name="workout-program-editor" />
        <Stack.Screen name="rest-day-meals" />
        <Stack.Screen name="profile/units" />
      </Stack>
    </>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const onLogin = segments[0] === "login";
    if (!user && !onLogin) {
      router.replace("/login");
    } else if (user && onLogin) {
      router.replace("/(tabs)");
    }
  }, [user, loading, segments, router]);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: PRESETS.light.bg,
        }}
      >
        <ActivityIndicator color="#8b5cf6" size="large" />
      </View>
    );
  }

  return <>{children}</>;
}

function webSafeAreaMetrics() {
  if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
  const insets = readWebSafeAreaInsets();
  return {
    frame: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
    insets,
  };
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    ...Ionicons.font,
  });
  const initialMetrics = useMemo(() => webSafeAreaMetrics(), []);

  if (!fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: PRESETS.light.bg,
        }}
      >
        <ActivityIndicator color="#8b5cf6" size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <WebViewportSync />
      <AuthProvider>
        <ThemeProvider>
          <UnitsProvider>
            <AuthGate>
              <ThemedApp />
            </AuthGate>
          </UnitsProvider>
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
