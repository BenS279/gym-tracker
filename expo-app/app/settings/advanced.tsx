import React from "react";
import { ClearDataSection } from "../../src/components/settings/ClearDataSection";
import { CreateUserSection } from "../../src/components/settings/CreateUserSection";
import { DevModeSection } from "../../src/components/settings/DevModeSection";
import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";

export default function SettingsAdvancedScreen() {
  return (
    <SettingsSubScreen title="Advanced">
      {(onSaved) => (
        <>
          <ClearDataSection onSaved={onSaved} />
          <CreateUserSection />
          <DevModeSection />
        </>
      )}
    </SettingsSubScreen>
  );
}
