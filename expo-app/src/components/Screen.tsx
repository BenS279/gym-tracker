import React from "react";
import { Platform, ScrollView, StyleSheet, View, ViewStyle } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { AppTabBar } from "./AppTabBar";
import { isStandalonePwa, readWebSafeAreaInsets, webTabBarClearance } from "../lib/webPwa";
import { useColors } from "../theme/ThemeContext";
import { radialPageBackground } from "../theme/legacyStyles";

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  /** @deprecated Tab bar is always shown; kept for compatibility */
  withTabBar?: boolean;
  centered?: boolean;
  maxWidth?: number;
}

export function Screen({
  children,
  scroll = true,
  style,
  contentStyle,
  centered = false,
  maxWidth = 560,
}: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const webStandalone = Platform.OS === "web" && isStandalonePwa();
  const bottomInset =
    Platform.OS === "web"
      ? Math.max(readWebSafeAreaInsets().bottom, insets.bottom)
      : insets.bottom;
  const scrollBottomPad = webStandalone ? webTabBarClearance(bottomInset) : 20;

  const innerStyle: ViewStyle = centered
    ? { maxWidth, width: "100%", alignSelf: "center", gap: 22 }
    : { gap: 14 };

  const body = scroll ? (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingBottom: scrollBottomPad },
        innerStyle,
        contentStyle,
      ]}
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
      style={[
        styles.safe,
        radialPageBackground(colors.bg, colors.gradientStart),
        Platform.OS === "web" ? styles.safeWeb : null,
        style,
      ]}
      edges={["top", "left", "right"]}
    >
      <View style={[styles.page, Platform.OS === "web" ? styles.pageWeb : null]}>
        {body}
        <AppTabBar />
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
  safeWeb: {
    flex: 1,
  },
  pageWeb: {
    flex: 1,
  },
});
