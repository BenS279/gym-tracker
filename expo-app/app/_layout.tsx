import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Platform, View } from "react-native";
import React, { useEffect, useState } from "react";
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
import { hasCompletedOnboarding } from "../src/lib/onboardingStorage";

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
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="billing-lockout" />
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
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(true);

  useEffect(() => {
    if (!user) {
      setOnboardingChecked(true);
      setOnboardingDone(true);
      return;
    }
    let cancelled = false;
    void hasCompletedOnboarding().then((done) => {
      if (!cancelled) {
        setOnboardingDone(done);
        setOnboardingChecked(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (loading || !onboardingChecked) return;
    const preview = isCoachPreviewActive();
    const root = segments[0];
    const onLogin = root === "login";
    const onSignup = root === "signup";
    const onForgotPassword = root === "forgot-password";
    const onRecoverPassword = root === "recover-password";
    const onAcceptCoachLink = root === "accept-coach-link";
    const onResetPassword = root === "reset-password";
    const onOnboarding = root === "onboarding";
    const onBillingLockout = root === "billing-lockout";
    const onLegal = root === "legal";
    const onAdminDev = root === "admin-dev";
    const onPublicAuth =
      onLogin ||
      onSignup ||
      onForgotPassword ||
      onRecoverPassword ||
      onAcceptCoachLink ||
      onLegal;

    if (!user && !onPublicAuth && !onAdminDev && !preview) {
      router.replace("/login");
      return;
    }

    if (user?.mustResetPassword && !onResetPassword) {
      router.replace("/reset-password");
      return;
    }

    if (user && !user.mustResetPassword && (onLogin || onSignup)) {
      router.replace("/(tabs)");
      return;
    }

    if (user && !user.mustResetPassword && onResetPassword) {
      router.replace("/(tabs)");
      return;
    }

    if (user && !user.mustResetPassword && !onboardingDone && !onOnboarding && !onPublicAuth) {
      router.replace("/onboarding");
      return;
    }

    if (
      user?.coaching?.accessBlocked &&
      !onBillingLockout &&
      !onPublicAuth &&
      !onAdminDev &&
      !preview &&
      root !== "profile"
    ) {
      router.replace("/billing-lockout");
    }
  }, [user, loading, segments, router, onboardingChecked, onboardingDone]);

  if (loading || (user && !onboardingChecked)) {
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
