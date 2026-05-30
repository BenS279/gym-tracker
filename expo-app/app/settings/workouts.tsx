import React from "react";

import { ExerciseDatabaseSection } from "../../src/components/settings/ExerciseDatabaseSection";

import { SettingsSubScreen } from "../../src/components/settings/SettingsSubScreen";

import { WorkoutPreferencesSection } from "../../src/components/settings/WorkoutPreferencesSection";

import { WorkoutProgramsSettingsSection } from "../../src/components/settings/WorkoutProgramsSettingsSection";



export default function SettingsWorkoutsScreen() {

  return (

    <SettingsSubScreen title="Workouts">

      {(onSaved) => (

        <>

          <ExerciseDatabaseSection onSaved={onSaved} />

          <WorkoutProgramsSettingsSection onSaved={onSaved} />

          <WorkoutPreferencesSection onSaved={onSaved} />

        </>

      )}

    </SettingsSubScreen>

  );

}

