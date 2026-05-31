import React from "react";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { adminPanelUrl } from "../../src/lib/adminPanelUrl";
import { useAuth } from "../../src/theme/AuthContext";
import { useColors } from "../../src/theme/ThemeContext";
import { MealsLinksSection } from "../../src/components/settings/MealsLinksSection";
import { SupplementsEditorSection } from "../../src/components/settings/SupplementsEditorSection";
import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";

function AdminPanelLink() {
  const colors = useColors();
  const router = useRouter();
  const url = adminPanelUrl();

  return (
    <View style={{ marginBottom: 16 }}>
      <Pressable
        onPress={() => router.push("/admin")}
        style={{
          padding: 12,
          borderRadius: 10,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Text style={{ color: colors.accent, fontWeight: "600" }}>Open admin panel</Text>
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>/admin</Text>
      </Pressable>
    </View>
  );
}

export default function SettingsNutritionScreen() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  return (
    <SettingsSubScreen title="Nutrition">
      {(onSaved) => (
        <>
          {isAdmin ? <AdminPanelLink /> : null}
          <MealsLinksSection />
          <SupplementsEditorSection onSaved={onSaved} />
        </>
      )}
    </SettingsSubScreen>
  );
}
