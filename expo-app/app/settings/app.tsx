import React from "react";
import { AppearanceSection } from "../../src/components/settings/AppearanceSection";
import { PushNotificationsSection } from "../../src/components/settings/PushNotificationsSection";
import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";

export default function SettingsAppScreen() {
  return (
    <SettingsSubScreen title="App">
      {(onSaved) => (
        <>
          <AppearanceSection onSaved={onSaved} />
          <PushNotificationsSection />
        </>
      )}
    </SettingsSubScreen>
  );
}
