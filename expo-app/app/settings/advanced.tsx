import { Redirect } from "expo-router";
import React from "react";
import { ClearDataSection } from "../../src/components/settings/ClearDataSection";
import { DevCoachingSection } from "../../src/components/settings/DevCoachingSection";
import { DevModeSection } from "../../src/components/settings/DevModeSection";
import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";
import { useAuth } from "../../src/theme/AuthContext";

export default function SettingsAdvancedScreen() {
  const { user } = useAuth();
  if (user?.role !== "admin") {
    return <Redirect href="/settings" />;
  }

  return (
    <SettingsSubScreen title="Advanced">
      {(onSaved) => (
        <>
          <ClearDataSection onSaved={onSaved} />
          <DevCoachingSection />
          <DevModeSection />
        </>
      )}
    </SettingsSubScreen>
  );
}
