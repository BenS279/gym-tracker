import React from "react";
import { CardioTargetsSection } from "../../src/components/settings/CardioTargetsSection";
import { CheckInFormSection } from "../../src/components/settings/CheckInFormSection";
import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";

export default function SettingsDailyTrackingScreen() {
  return (
    <SettingsSubScreen title="Daily tracking">
      {(onSaved) => (
        <>
          <CheckInFormSection onSaved={onSaved} />
          <CardioTargetsSection onSaved={onSaved} />
        </>
      )}
    </SettingsSubScreen>
  );
}
