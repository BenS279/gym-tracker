import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { NavCard } from "../src/components/NavCard";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { markOnboardingComplete } from "../src/lib/onboardingStorage";
import { useAuth } from "../src/theme/AuthContext";
import { useClientApp } from "../src/theme/ClientAppContext";
import { useColors } from "../src/theme/ThemeContext";

const STEPS = [
  {
    title: "Welcome to YourPT",
    body: "Your home screen shows the tools your coach has enabled — workouts, nutrition, check-ins, and more.",
    icon: "home-outline" as const,
  },
  {
    title: "Daily & weekly check-ins",
    body: "Log how you feel each day. Once a week, complete your review (including progress photos on web or mobile).",
    icon: "clipboard-outline" as const,
  },
  {
    title: "Stay connected",
    body: "Message your coach, view resources, and join challenges — all from your home modules.",
    icon: "chatbubbles-outline" as const,
  },
];

export default function OnboardingScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const { config } = useClientApp();
  const [step, setStep] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const isCoached = Boolean(user?.coaching?.isCoached);
  const totalSteps = isCoached ? STEPS.length : STEPS.length + 1;
  const isLast = step >= totalSteps - 1;

  const finish = async () => {
    setFinishing(true);
    try {
      await markOnboardingComplete();
      router.replace("/(tabs)");
    } finally {
      setFinishing(false);
    }
  };

  const renderStep = () => {
    if (!isCoached && step === STEPS.length) {
      return (
        <Card>
          <Text style={[styles.stepTitle, { color: colors.text }]}>Connect with your coach</Text>
          <MutedText style={styles.stepBody}>
            Have a coach code? Link your account now, or skip and do it later from Profile → Coaching.
          </MutedText>
          <NavCard
            href="/profile/coaching"
            title="Link a coach"
            description="Enter your coach's invite code"
            icon="people-outline"
            iconColor="violet"
          />
        </Card>
      );
    }

    const current = STEPS[step];
    return (
      <Card style={styles.stepCard}>
        <View style={[styles.iconCircle, { backgroundColor: `${colors.accent}22` }]}>
          <Ionicons name={current.icon} size={32} color={colors.accent} />
        </View>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{current.title}</Text>
        <MutedText style={styles.stepBody}>{current.body}</MutedText>
        {step === 0 && config?.branding?.appName ? (
          <MutedText style={{ marginTop: 8 }}>
            You&apos;re using {config.branding.appName}.
          </MutedText>
        ) : null}
      </Card>
    );
  };

  return (
    <Screen scroll centered>
      <AppHeader
        title="Getting started"
        subtitle={`Step ${step + 1} of ${totalSteps}`}
        showSettings={false}
        showNotifications={false}
      />

      {renderStep()}

      <View style={styles.dots}>
        {Array.from({ length: totalSteps }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor: i === step ? colors.accent : colors.border,
                width: i === step ? 20 : 8,
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.actions}>
        {step > 0 ? (
          <Pressable onPress={() => setStep((s) => s - 1)} style={styles.secondary}>
            <Text style={{ color: colors.muted, fontWeight: "600" }}>Back</Text>
          </Pressable>
        ) : (
          <View style={styles.secondary} />
        )}
        <PrimaryButton
          title={isLast ? (finishing ? "Starting…" : "Get started") : "Next"}
          onPress={isLast ? finish : () => setStep((s) => s + 1)}
          disabled={finishing}
          style={{ flex: 1 }}
        />
      </View>

      {!isLast ? (
        <Pressable onPress={finish} style={styles.skip}>
          <Text style={{ color: colors.muted }}>Skip tour</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepCard: { alignItems: "center", paddingVertical: 24 },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  stepTitle: { fontSize: 22, fontWeight: "700", textAlign: "center", marginBottom: 8 },
  stepBody: { textAlign: "center", lineHeight: 22 },
  dots: { flexDirection: "row", gap: 6, justifyContent: "center", marginVertical: 20 },
  dot: { height: 8, borderRadius: 4 },
  actions: { flexDirection: "row", alignItems: "center", gap: 12 },
  secondary: { minWidth: 64, padding: 12 },
  skip: { alignSelf: "center", marginTop: 16, padding: 8 },
});
