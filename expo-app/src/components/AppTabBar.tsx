import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { enabledNavigationTabs, moduleHref } from "../lib/clientAppConfig";
import type { ClientAppModuleKey } from "../lib/clientAppConfig";
import { useClientApp } from "../theme/ClientAppContext";
import { useColors } from "../theme/ThemeContext";
import { panelGradient } from "../theme/legacyStyles";

function normalizePath(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/$/, "");
}

function activeTabKey(
  pathname: string,
  tabs: Array<{ key: ClientAppModuleKey; route: string }>
): ClientAppModuleKey | null {
  const current = normalizePath(pathname);
  for (const tab of tabs) {
    const route = normalizePath(tab.route);
    if (tab.key === "home") {
      if (current === "/" || current === "/(tabs)" || current.endsWith("/index")) {
        return tab.key;
      }
      continue;
    }
    if (current === route || current.startsWith(`${route}/`)) {
      return tab.key;
    }
  }
  return null;
}

export function AppTabBar() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { config } = useClientApp();
  const tabs = useMemo(() => enabledNavigationTabs(config), [config]);
  const active = activeTabKey(pathname, tabs);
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
        const icon = tab.icon as keyof typeof Ionicons.glyphMap;
        return (
          <Pressable
            key={tab.key}
            onPress={() => router.replace(moduleHref(tab.key) as never)}
            style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isActive }}
          >
            <Ionicons name={icon} size={22} color={tint} />
            <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
              {tab.label}
            </Text>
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
    maxWidth: "100%",
  },
});
