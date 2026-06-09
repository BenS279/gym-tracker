import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { isCoachPreviewActive } from "../lib/coachPreview";

export function CoachPreviewBanner() {
  if (Platform.OS !== "web" || !isCoachPreviewActive()) {
    return null;
  }

  return (
    <View style={styles.banner} pointerEvents="none">
      <Text style={styles.text}>Preview only — demo data, nothing is saved</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    backgroundColor: "rgba(139, 92, 246, 0.92)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  text: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
});
