import React from "react";
import { Pressable, Text, View } from "react-native";
import { useAuth } from "../../src/theme/AuthContext";
import { useColors } from "../../src/theme/ThemeContext";
import { openAdminPanel } from "../../src/lib/adminPanelUrl";
import { canManageSupplements } from "../../src/lib/coachingAccess";
import { MealsLinksSection } from "../../src/components/settings/MealsLinksSection";
import { SupplementsEditorSection } from "../../src/components/settings/SupplementsEditorSection";
import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";

function AdminPanelLink() {
  const colors = useColors();

  return (
    <View style={{ marginBottom: 16 }}>
      <Pressable
        onPress={openAdminPanel}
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
  const supplementsEditable = canManageSupplements(user);

  return (
    <SettingsSubScreen title="Nutrition">
      {(onSaved) => (
        <>
          {isAdmin ? <AdminPanelLink /> : null}
          <MealsLinksSection />
          {supplementsEditable ? <SupplementsEditorSection onSaved={onSaved} /> : null}
        </>
      )}
    </SettingsSubScreen>
  );
}
