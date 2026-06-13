import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { COOKIE_CONSENT_KEY, COOKIE_NOTICE_TEXT } from "../../../../shared/legal/content";
import { useColors } from "../../theme/ThemeContext";

function hasConsent(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(COOKIE_CONSENT_KEY) === "1";
  } catch {
    return true;
  }
}

function storeConsent(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function CookieConsentBanner() {
  const colors = useColors();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    setVisible(!hasConsent());
  }, []);

  if (Platform.OS !== "web" || !visible) return null;

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: colors.panel, borderColor: colors.border },
      ]}
      accessibilityRole="alert"
    >
      <Text style={[styles.text, { color: colors.text }]}>
        {COOKIE_NOTICE_TEXT}{" "}
        <Link href="/legal/privacy" asChild>
          <Text style={{ color: colors.accent, fontWeight: "700" }}>Privacy Policy</Text>
        </Link>
      </Text>
      <Pressable
        onPress={() => {
          storeConsent();
          setVisible(false);
        }}
        style={[styles.button, { backgroundColor: colors.buttonBg }]}
        accessibilityRole="button"
        accessibilityLabel="Accept cookie notice"
      >
        <Text style={[styles.buttonText, { color: colors.buttonText }]}>OK</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "fixed" as unknown as "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    zIndex: 1000,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 12,
    maxWidth: 720,
    alignSelf: "center",
    ...(Platform.OS === "web"
      ? {
          boxShadow: "0 12px 40px rgba(0,0,0,0.12)",
        }
      : {}),
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
  },
  button: {
    alignSelf: "flex-start",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  buttonText: {
    fontWeight: "700",
    fontSize: 14,
  },
});
