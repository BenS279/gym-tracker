import React from "react";
import { CardioTargetsSection } from "../../src/components/settings/CardioTargetsSection";
import { CheckInFormSection } from "../../src/components/settings/CheckInFormSection";
import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";
import { Card } from "../../src/components/Card";
import { MutedText } from "../../src/components/MutedText";
import { useAuth } from "../../src/theme/AuthContext";
import {
  canManageCardioTargets,
  canManageCheckInForm,
  coachedCheckInFormMessage,
} from "../../src/lib/coachingAccess";

export default function SettingsDailyTrackingScreen() {
  const { user } = useAuth();
  const formEditable = canManageCheckInForm(user);
  const cardioEditable = canManageCardioTargets(user);

  return (
    <SettingsSubScreen title="Daily tracking">
      {(onSaved) => (
        <>
          {formEditable ? (
            <CheckInFormSection onSaved={onSaved} />
          ) : (
            <Card>
              <MutedText>{coachedCheckInFormMessage(user)}</MutedText>
            </Card>
          )}
          {cardioEditable ? <CardioTargetsSection onSaved={onSaved} /> : null}
        </>
      )}
    </SettingsSubScreen>
  );
}
