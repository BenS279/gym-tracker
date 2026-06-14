import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Platform, View } from "react-native";
import React, { useEffect } from "react";
import { useFonts } from "expo-font";
import { Ionicons } from "@expo/vector-icons";
import { PRESETS } from "../src/theme/colors";
import { AuthProvider, useAuth } from "../src/theme/AuthContext";
import { ClientAppProvider } from "../src/theme/ClientAppContext";
import { ThemeProvider, useTheme } from "../src/theme/ThemeContext";
import { UnitsProvider } from "../src/theme/UnitsContext";
import { CoachPreviewBanner } from "../src/components/CoachPreviewBanner";
import { CookieConsentBanner } from "../src/components/legal/CookieConsentBanner";
import { initCoachPreviewSandbox, isCoachPreviewActive } from "../src/lib/coachPreview";
import { applyCoachPreviewEmbedLayout } from "../src/lib/coachPreviewEmbed";
import { coachPortalApexUrl, isCoachPortalHost } from "../src/lib/coachPortal";

function ThemedApp() {
  const { colors, settings } = useTheme();

  return (
    <>
      <CoachPreviewBanner />
      <CookieConsentBanner />
      <StatusBar style={settings.mode === "light" ? "dark" : "light"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="recover-password" />
        <Stack.Screen name="accept-coach-link" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="legal" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="check-in" />
        <Stack.Screen name="weekly-check-in" />
        <Stack.Screen name="weekly-habits" />
        <Stack.Screen name="cardio-steps" />
        <Stack.Screen name="nutrition-plans" />
        <Stack.Screen name="daily-calorie-tracker" />
        <Stack.Screen name="training-meals/edit" />
        <Stack.Screen name="training-meals/view" />
        <Stack.Screen name="supplements" />
        <Stack.Screen name="coaching-roadmap" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="admin-dev" options={{ headerShown: false }} />
        <Stack.Screen name="workout-programs" />
        <Stack.Screen name="workout-program-editor" />
        <Stack.Screen name="rest-day-meals" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="messaging" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="resources" />
        <Stack.Screen name="body-measurements" />
        <Stack.Screen name="weigh-ins" />
        <Stack.Screen name="challenges" />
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
    const preview = isCoachPreviewActive();
    const onLogin = segments[0] === "login";
    const onSignup = segments[0] === "signup";
    const onForgotPassword = segments[0] === "forgot-password";
    const onRecoverPassword = segments[0] === "recover-password";
    const onAcceptCoachLink = segments[0] === "accept-coach-link";
    const onResetPassword = segments[0] === "reset-password";
    const onLegal = segments[0] === "legal";
    const onAdminDev = segments[0] === "admin-dev";
    const onPublicAuth =
      onLogin ||
      onSignup ||
      onForgotPassword ||
      onRecoverPassword ||
      onAcceptCoachLink ||
      onLegal;
    if (!user && !onPublicAuth && !onAdminDev && !preview) {
      router.replace("/login");
    } else if (user?.mustResetPassword && !onResetPassword) {
      router.replace("/reset-password");
    } else if (user && !user.mustResetPassword && (onLogin || onSignup)) {
      router.replace("/(tabs)");
    } else if (user && !user.mustResetPassword && onResetPassword) {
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

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    ...Ionicons.font,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    void initCoachPreviewSandbox().then(() => {
      if (isCoachPreviewActive()) {
        applyCoachPreviewEmbedLayout();
      }
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    if (!isCoachPortalHost()) return;
    const path = window.location.pathname;
    if (path.startsWith("/coach") || path.startsWith("/admin")) {
      window.location.replace(`${coachPortalApexUrl()}${path}`);
    }
  }, []);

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
    <AuthProvider>
      <ClientAppProvider>
        <ThemeProvider>
          <UnitsProvider>
            <AuthGate>
              <ThemedApp />
            </AuthGate>
          </UnitsProvider>
        </ThemeProvider>
      </ClientAppProvider>
    </AuthProvider>
  );
}
