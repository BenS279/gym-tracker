import React from "react";
import { StyleSheet, View } from "react-native";
import { AppHeader } from "../../src/components/AppHeader";
import { MutedText } from "../../src/components/MutedText";
import { NavCard } from "../../src/components/NavCard";
import { Screen } from "../../src/components/Screen";

const CATEGORIES = [
  {
    href: "/settings/app" as const,
    title: "App",
    description: "Theme, colours, and display",
    icon: "color-palette-outline" as const,
    iconColor: "violet" as const,
  },
  {
    href: "/settings/daily-tracking" as const,
    title: "Daily tracking",
    description: "Check-in form and cardio targets",
    icon: "checkbox-outline" as const,
    iconColor: "green" as const,
  },
  {
    href: "/settings/nutrition" as const,
    title: "Nutrition",
    description: "Foods, supplements, and meal plans",
    icon: "nutrition-outline" as const,
    iconColor: "orange" as const,
  },
  {
    href: "/settings/workouts" as const,
    title: "Workouts",
    description: "Exercises, programs, and units",
    icon: "barbell-outline" as const,
    iconColor: "blue" as const,
  },
  {
    href: "/settings/advanced" as const,
    title: "Advanced",
    description: "Clear data, developer tools",
    icon: "construct-outline" as const,
    iconColor: "teal" as const,
  },
];

export default function SettingsHubScreen() {
  return (
    <Screen scroll>
      <AppHeader subtitle="Settings" back />
      <MutedText style={styles.intro}>
        Choose a category to configure your app, tracking, nutrition, or workouts.
      </MutedText>
      <View style={styles.list}>
        {CATEGORIES.map((cat) => (
          <NavCard key={cat.href} {...cat} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: 4 },
  list: { gap: 10 },
});
