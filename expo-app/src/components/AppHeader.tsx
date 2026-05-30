import React from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "../theme/ThemeContext";
import { panelGradient } from "../theme/legacyStyles";

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  showSettings?: boolean;
  showNotifications?: boolean;
  back?: boolean;
  dashboard?: boolean;
}

export function AppHeader({
  title = "Gym Tracker",
  subtitle,
  showSettings = true,
  showNotifications = true,
  back = false,
  dashboard = false,
}: AppHeaderProps) {
  const colors = useColors();
  const iconRadius = dashboard ? 14 : 12;

  const iconStyle = [
    styles.iconBtn,
    panelGradient(colors.panel, colors.panel2),
    {
      borderColor: colors.border,
      borderRadius: iconRadius,
      shadowColor: colors.shadow,
    },
  ];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <View style={styles.titles}>
          {back && (
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Pressable>
          )}
          <View style={styles.titleBlock}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text>
            ) : null}
          </View>
        </View>
        <View style={styles.nav}>
          {showNotifications && (
            <Pressable
              style={iconStyle}
              onPress={() => Alert.alert("Notifications", "Notifications are coming soon.")}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
            </Pressable>
          )}
          {showSettings && (
            <Pressable
              style={iconStyle}
              accessibilityLabel="Settings"
              onPress={() => router.push("/settings")}
            >
              <Ionicons name="settings-outline" size={22} color={colors.text} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  top: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  titles: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
  },
  backBtn: {
    marginTop: 2,
    marginRight: 4,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 8,
    lineHeight: 20,
  },
  nav: {
    flexDirection: "row",
    gap: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 2,
  },
});
