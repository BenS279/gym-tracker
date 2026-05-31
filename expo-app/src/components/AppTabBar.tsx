import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, useSegments } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "../theme/ThemeContext";
import { panelGradient } from "../theme/legacyStyles";

type TabId = "home" | "progress" | "profile";

const TABS: { id: TabId; label: string; icon: keyof typeof Ionicons.glyphMap; route: string }[] = [
  { id: "home", label: "Home", icon: "home", route: "/" },
  { id: "progress", label: "Progress", icon: "stats-chart", route: "/progress" },
  { id: "profile", label: "Profile", icon: "person", route: "/profile" },
];

function activeTabFromSegments(segments: string[]): TabId | null {
  if (segments[0] !== "(tabs)") return null;
  if (segments[1] === "progress") return "progress";
  if (segments[1] === "profile") return "profile";
  return "home";
}

export function AppTabBar() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segments = useSegments();
  const active = activeTabFromSegments(segments as string[]);
  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <View
      style={[
        styles.shell,
        {
          backgroundColor: colors.panel2,
          borderTopColor: colors.border,
          paddingBottom: bottomPad,
        },
      ]}
    >
      <View
        style={[
          styles.bar,
          panelGradient(colors.panel, colors.panel2),
          { shadowColor: colors.shadow },
        ]}
      >
        {TABS.map((tab) => {
          const isActive = active === tab.id;
          const tint = isActive ? colors.tabActive : colors.muted;
          return (
            <Pressable
              key={tab.id}
              onPress={() => router.replace(tab.route as never)}
              style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
            >
              <Ionicons name={tab.icon} size={22} color={tint} />
              <Text style={[styles.label, { color: tint }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flexShrink: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bar: {
    flexDirection: "row",
    alignItems: "stretch",
    paddingTop: 10,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    minHeight: 56,
  },
  itemPressed: {
    opacity: 0.85,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
  },
});
