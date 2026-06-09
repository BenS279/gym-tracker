import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { AppHeader } from "../../src/components/AppHeader";
import { MutedText } from "../../src/components/MutedText";
import { NavCard } from "../../src/components/NavCard";
import { Screen } from "../../src/components/Screen";
import { useAuth } from "../../src/theme/AuthContext";

const APP_CATEGORY = {
  href: "/settings/app" as const,
  title: "App",
  description: "Theme, colours, and display",
  icon: "color-palette-outline" as const,
  iconColor: "violet" as const,
};

const ADVANCED_CATEGORY = {
  href: "/settings/advanced" as const,
  title: "Advanced",
  description: "Clear data, developer tools",
  icon: "construct-outline" as const,
  iconColor: "teal" as const,
};

export default function SettingsHubScreen() {
  const { user } = useAuth();
  const categories = useMemo(() => {
    const items = [APP_CATEGORY];
    if (user?.role === "admin") {
      items.push(ADVANCED_CATEGORY);
    }
    return items;
  }, [user?.role]);

  return (
    <Screen scroll>
      <AppHeader subtitle="Settings" back />
      <MutedText style={styles.intro}>
        Choose a category to configure your app.
      </MutedText>
      <View style={styles.list}>
        {categories.map((cat) => (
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
