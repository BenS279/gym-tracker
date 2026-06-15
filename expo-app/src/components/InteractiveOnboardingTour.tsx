import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { enabledNavigationTabs } from "../lib/clientAppConfig";
import type { ClientAppModuleKey } from "../lib/clientAppConfig";
import { useOnboarding } from "../theme/OnboardingContext";
import { useClientApp } from "../theme/ClientAppContext";
import { useColors } from "../theme/ThemeContext";
import { PrimaryButton } from "./PrimaryButton";
import { MutedText } from "./MutedText";

function HighlightHint({
  highlight,
  tabKey,
}: {
  highlight: string;
  tabKey?: ClientAppModuleKey;
}) {
  const colors = useColors();
  const { config } = useClientApp();
  const tabs = enabledNavigationTabs(config);
  const tabLabel = tabs.find((t) => t.key === tabKey)?.label;

  if (highlight === "modules") {
    return (
      <View style={[styles.hintBanner, { backgroundColor: `${colors.accent}14`, borderColor: colors.accent }]}>
        <Ionicons name="arrow-down" size={18} color={colors.accent} />
        <Text style={[styles.hintText, { color: colors.text }]}>
          Your modules are on this screen — scroll to explore them
        </Text>
      </View>
    );
  }

  if (highlight === "check-in") {
    return (
      <View style={[styles.hintBanner, { backgroundColor: `${colors.accent}14`, borderColor: colors.accent }]}>
        <Ionicons name="arrow-down" size={18} color={colors.accent} />
        <Text style={[styles.hintText, { color: colors.text }]}>
          Look for the Daily check-in card on your home screen
        </Text>
      </View>
    );
  }

  if (highlight === "tab-bar" && tabLabel) {
    return (
      <View style={[styles.hintBanner, { backgroundColor: `${colors.accent}14`, borderColor: colors.accent }]}>
        <Ionicons name="arrow-down" size={18} color={colors.accent} />
        <Text style={[styles.hintText, { color: colors.text }]}>
          Tap the <Text style={{ fontWeight: "700" }}>{tabLabel}</Text> tab in the bar below
        </Text>
      </View>
    );
  }

  return null;
}

export function InteractiveOnboardingTour() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { active, currentStep, stepIndex, steps, isLastStep, next, skip } = useOnboarding();

  if (!active || !currentStep) return null;

  const progress = `${stepIndex + 1} / ${steps.length}`;

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <View style={styles.scrim} pointerEvents="none" />

        <View
          style={[
            styles.hintArea,
            { top: insets.top + 72 },
          ]}
          pointerEvents="none"
        >
          <HighlightHint highlight={currentStep.highlight} tabKey={currentStep.tabKey} />
        </View>

        {currentStep.highlight === "tab-bar" ? (
          <View
            style={[
              styles.tabGlow,
              {
                bottom: Math.max(insets.bottom, 8) + 56,
                borderColor: colors.accent,
                backgroundColor: `${colors.accent}12`,
              },
            ]}
            pointerEvents="none"
          />
        ) : null}

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.panel,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, 16),
              shadowColor: colors.shadow,
            },
          ]}
          pointerEvents="auto"
        >
          <View style={styles.cardHeader}>
            <View style={[styles.iconCircle, { backgroundColor: `${colors.accent}22` }]}>
              <Ionicons name={currentStep.icon} size={22} color={colors.accent} />
            </View>
            <View style={styles.cardHeaderText}>
              <MutedText style={styles.progress}>{progress}</MutedText>
              <Text style={[styles.title, { color: colors.text }]}>{currentStep.title}</Text>
            </View>
            <Pressable
              onPress={() => void skip()}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Skip tour"
            >
              <Text style={[styles.skipLink, { color: colors.muted }]}>Skip</Text>
            </Pressable>
          </View>

          <Text style={[styles.body, { color: colors.text }]}>{currentStep.body}</Text>

          <MutedText style={styles.exploreHint}>
            Explore the screen above, then tap Next when you&apos;re ready.
          </MutedText>

          {currentStep.optional ? (
            <MutedText style={styles.optionalNote}>Optional — you can explore this later</MutedText>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={() => void skip()}
              style={styles.skipButton}
              accessibilityRole="button"
              accessibilityLabel="Skip tour"
            >
              <Text style={[styles.skipButtonText, { color: colors.muted }]}>Skip tour</Text>
            </Pressable>
            <PrimaryButton
              title={isLastStep ? "Get started" : "Next"}
              onPress={next}
              style={{ flex: 1 }}
            />
          </View>
        </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    justifyContent: "flex-end",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  hintArea: {
    position: "absolute",
    left: 16,
    right: 16,
  },
  hintBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  hintText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  tabGlow: {
    position: "absolute",
    left: 12,
    right: 12,
    height: 72,
    borderRadius: 16,
    borderWidth: 2,
  },
  card: {
    borderTopWidth: 1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderText: {
    flex: 1,
    gap: 2,
  },
  progress: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
  },
  skipLink: {
    fontSize: 14,
    fontWeight: "600",
    paddingTop: 4,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  exploreHint: {
    marginTop: 10,
    fontSize: 13,
    fontStyle: "italic",
  },
  optionalNote: {
    marginTop: 8,
    fontSize: 13,
  },
  actions: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  skipButton: {
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  skipButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
