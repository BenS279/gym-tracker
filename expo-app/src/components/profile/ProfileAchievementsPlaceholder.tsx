import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "../../theme/ThemeContext";
import { MutedText } from "../MutedText";

const PLACEHOLDER_ACHIEVEMENTS = [
  { icon: "flame-outline" as const, title: "Streak starter", hint: "7-day check-in streak" },
  { icon: "barbell-outline" as const, title: "First workout", hint: "Complete a session" },
  { icon: "footsteps-outline" as const, title: "Step goal", hint: "Hit weekly steps target" },
  { icon: "heart-outline" as const, title: "Cardio regular", hint: "4 cardio sessions in a week" },
  { icon: "trophy-outline" as const, title: "Consistency", hint: "30 total check-ins" },
  { icon: "medal-outline" as const, title: "Program finisher", hint: "Complete a full program" },
];

export function ProfileAchievementsPlaceholder() {
  const colors = useColors();

  return (
    <View style={styles.wrap}>
      <MutedText style={styles.intro}>
        Badges and milestones will unlock here once achievements are added.
      </MutedText>
      <View style={styles.grid}>
        {PLACEHOLDER_ACHIEVEMENTS.map((item) => (
          <View
            key={item.title}
            style={[styles.badge, { backgroundColor: colors.pillBg, borderColor: colors.border }]}
          >
            <View style={[styles.iconWrap, { backgroundColor: colors.inputBg }]}>
              <Ionicons name={item.icon} size={20} color={colors.muted} />
            </View>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {item.title}
            </Text>
            <MutedText style={styles.hint} numberOfLines={2}>
              {item.hint}
            </MutedText>
            <View style={[styles.soonPill, { borderColor: colors.border }]}>
              <Text style={[styles.soonText, { color: colors.muted }]}>Locked</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  intro: {
    fontSize: 13,
    lineHeight: 18,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  badge: {
    width: "48%",
    flexGrow: 1,
    minWidth: 140,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
  },
  hint: {
    fontSize: 11,
    lineHeight: 15,
    minHeight: 30,
  },
  soonPill: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 2,
  },
  soonText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
});
