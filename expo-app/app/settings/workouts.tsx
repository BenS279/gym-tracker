import React from "react";

import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";

import { WorkoutPreferencesSection } from "../../src/components/settings/WorkoutPreferencesSection";

import { WorkoutProgramsSettingsSection } from "../../src/components/settings/WorkoutProgramsSettingsSection";



export default function SettingsWorkoutsScreen() {

  return (

    <SettingsSubScreen title="Workouts">

      {(onSaved) => (

        <>

          <WorkoutProgramsSettingsSection onSaved={onSaved} />

          <WorkoutPreferencesSection onSaved={onSaved} />

        </>

      )}

    </SettingsSubScreen>

  );

}
