import React from "react";
import { ScrollView, StyleSheet, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppTabBar } from "./AppTabBar";
import { useColors } from "../theme/ThemeContext";
import { radialPageBackground } from "../theme/legacyStyles";

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  /** @deprecated Tab bar is always shown; kept for compatibility */
  withTabBar?: boolean;
  /** Hide bottom tab bar (e.g. full-screen chat). */
  hideTabBar?: boolean;
  centered?: boolean;
  maxWidth?: number;
}

export function Screen({
  children,
  scroll = true,
  style,
  contentStyle,
  centered = false,
  hideTabBar = false,
  maxWidth = 560,
}: ScreenProps) {
  const colors = useColors();

  const innerStyle: ViewStyle = centered
    ? { maxWidth, width: "100%", alignSelf: "center", gap: 22 }
    : { gap: 14 };

  const body = scroll ? (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.scrollContent, innerStyle, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scroll, innerStyle, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView
      style={[styles.safe, radialPageBackground(colors.bg, colors.gradientStart), style]}
      edges={["top", "left", "right"]}
    >
      <View style={styles.page}>
        {body}
        {hideTabBar ? null : <AppTabBar />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
  },
});
