import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { useAuth } from "../src/theme/AuthContext";
import { useColors } from "../src/theme/ThemeContext";

export default function BillingLockoutScreen() {
  const colors = useColors();
  const { user, logout } = useAuth();

  const reason =
    user?.coaching?.accessBlockedReason ??
    "Your coach's account is inactive. Please contact your coach to restore access.";

  return (
    <Screen centered>
      <AppHeader subtitle="Account paused" showSettings={false} showNotifications={false} />

      <Card style={styles.card}>
        <View style={[styles.iconWrap, { backgroundColor: `${colors.error}18` }]}>
          <Ionicons name="pause-circle-outline" size={40} color={colors.error} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Access temporarily paused</Text>
        <MutedText style={styles.body}>{reason}</MutedText>
        <MutedText style={styles.body}>
          You can still sign out or view your profile. App features will return when your coach
          renews their subscription.
        </MutedText>

        <PrimaryButton
          title="View profile"
          onPress={() => router.push("/(tabs)/profile")}
          style={{ marginTop: 16 }}
        />
        <Pressable onPress={() => void logout()} style={styles.signOut}>
          <Text style={{ color: colors.muted, fontSize: 15 }}>Sign out</Text>
        </Pressable>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: "center", paddingVertical: 28 },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { fontSize: 20, fontWeight: "700", textAlign: "center", marginBottom: 8 },
  body: { textAlign: "center", marginTop: 6, lineHeight: 22 },
  signOut: { marginTop: 20, padding: 8 },
});
