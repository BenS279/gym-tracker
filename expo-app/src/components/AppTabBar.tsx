import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, useSegments } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { enabledNavigationTabs } from "../lib/clientAppConfig";
import { useClientApp } from "../theme/ClientAppContext";
import { useColors } from "../theme/ThemeContext";
import { panelGradient } from "../theme/legacyStyles";

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  home: "home",
  progress: "stats-chart",
  profile: "person",
};

function activeTabFromSegments(
  segments: string[],
  tabs: Array<{ key: string }>
): string | null {
  if (segments[0] !== "(tabs)") return null;
  const tabKey = segments[1] ?? "index";
  if (tabKey === "index") return tabs.find((t) => t.key === "home")?.key ?? "home";
  return tabs.find((t) => t.key === tabKey)?.key ?? tabKey;
}

export function AppTabBar() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segments = useSegments();
  const { config } = useClientApp();
  const tabs = useMemo(() => enabledNavigationTabs(config), [config]);
  const active = activeTabFromSegments(segments as string[], tabs);
  const bottomPad = Math.max(insets.bottom, 8);

  if (tabs.length === 0) return null;

  return (
    <View
      style={[
        styles.bar,
        panelGradient(colors.panel, colors.panel2),
        {
          borderTopColor: colors.border,
          paddingBottom: bottomPad,
          shadowColor: colors.shadow,
        },
      ]}
    >
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        const tint = isActive ? colors.tabActive : colors.muted;
        const icon = ICONS[tab.key] ?? "ellipse-outline";
        return (
          <Pressable
            key={tab.key}
            onPress={() => router.replace(tab.route as never)}
            style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isActive }}
          >
            <Ionicons name={icon} size={22} color={tint} />
            <Text style={[styles.label, { color: tint }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "stretch",
    borderTopWidth: 1,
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
