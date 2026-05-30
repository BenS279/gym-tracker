import React, { useCallback, useEffect, useState } from "react";

import { StyleSheet, View } from "react-native";

import { Picker } from "@react-native-picker/picker";

import {

  fetchPrograms,

  fetchWorkoutPreferences,

  saveWorkoutPreferences,

  type ProgramSummary,

} from "../../lib/workout";

import { Card } from "../Card";

import { MutedText } from "../MutedText";

import { PrimaryButton } from "../PrimaryButton";

import { SettingsSectionHeader } from "../SettingsSectionHeader";

import { useColors } from "../../theme/ThemeContext";



interface WorkoutPreferencesSectionProps {

  onSaved: (message: string) => void;

}



export function WorkoutPreferencesSection({ onSaved }: WorkoutPreferencesSectionProps) {

  const colors = useColors();

  const [programs, setPrograms] = useState<ProgramSummary[]>([]);

  const [defaultProgramId, setDefaultProgramId] = useState("");

  const [hint, setHint] = useState("");



  const load = useCallback(async () => {

    try {

      const [data, programList] = await Promise.all([

        fetchWorkoutPreferences(),

        fetchPrograms(),

      ]);

      setPrograms(programList);

      setDefaultProgramId(

        data.preferences.activeProgramId != null

          ? String(data.preferences.activeProgramId)

          : ""

      );

      setHint("");

    } catch (err) {

      setHint(err instanceof Error ? err.message : "Could not load preferences.");

    }

  }, []);



  useEffect(() => {

    load();

  }, [load]);



  const save = async () => {

    try {

      await saveWorkoutPreferences({

        activeProgramId: defaultProgramId ? Number(defaultProgramId) : 0,

      });

      onSaved("Workout preferences saved.");

    } catch (err) {

      setHint(err instanceof Error ? err.message : "Could not save.");

    }

  };



  return (

    <Card>

      <SettingsSectionHeader title="Workout preferences" />

      <MutedText style={{ marginTop: 8 }}>

        Default program opens from the home screen. Weight and bodyweight units are managed in

        Profile → Units.

      </MutedText>



      <View style={styles.field}>

        <MutedText>Default program</MutedText>

        <View style={[styles.picker, { borderColor: colors.border }]}>

          <Picker

            selectedValue={defaultProgramId}

            onValueChange={setDefaultProgramId}

            dropdownIconColor={colors.text}

            style={{ color: colors.text }}

          >

            <Picker.Item label="None" value="" />

            {programs.map((p) => (

              <Picker.Item key={p.id} label={p.name} value={String(p.id)} />

            ))}

          </Picker>

        </View>

      </View>



      <PrimaryButton title="Save preferences" onPress={save} style={{ marginTop: 12 }} />

      {hint ? <MutedText error style={{ marginTop: 8 }}>{hint}</MutedText> : null}

    </Card>

  );

}



const styles = StyleSheet.create({

  field: { marginTop: 12, gap: 6 },

  picker: { borderWidth: 1, borderRadius: 12, overflow: "hidden" },

});


