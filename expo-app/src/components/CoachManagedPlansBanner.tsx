import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { coachPlansLockMessage } from "../lib/coachingAccess";
import type { AuthUser } from "../lib/authTypes";
import { useColors } from "../theme/ThemeContext";

export function CoachManagedPlansBanner({ user }: { user: AuthUser | null | undefined }) {
  const colors = useColors();
  if (!user?.coaching?.isCoached || !user.coaching.coachManagesPlans) {
    return null;
  }

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: `${colors.accent}14`, borderColor: `${colors.accent}44` },
      ]}
    >
      <Ionicons name="lock-closed-outline" size={18} color={colors.accent} style={styles.icon} />
      <Text style={[styles.text, { color: colors.text }]}>{coachPlansLockMessage(user)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  icon: { marginTop: 2 },
  text: { flex: 1, fontSize: 14, lineHeight: 20 },
});
