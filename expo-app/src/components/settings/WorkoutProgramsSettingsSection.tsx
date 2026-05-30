import React, { useCallback, useEffect, useState } from "react";

import { StyleSheet, Text, View } from "react-native";

import { router } from "expo-router";

import { deleteProgram, fetchPrograms, type ProgramSummary } from "../../lib/workout";

import { confirmAction, showAlert } from "../../lib/confirm";

import { Card } from "../Card";

import { GhostButton } from "../GhostButton";

import { MutedText } from "../MutedText";

import { PrimaryButton } from "../PrimaryButton";

import { SettingsSectionHeader } from "../SettingsSectionHeader";



interface WorkoutProgramsSettingsSectionProps {

  onSaved: (message: string) => void;

}



export function WorkoutProgramsSettingsSection({ onSaved }: WorkoutProgramsSettingsSectionProps) {

  const [programs, setPrograms] = useState<ProgramSummary[]>([]);

  const [hint, setHint] = useState("");



  const load = useCallback(async () => {

    try {

      setPrograms(await fetchPrograms());

      setHint("");

    } catch (err) {

      setHint(err instanceof Error ? err.message : "Could not load programs.");

    }

  }, []);



  useEffect(() => {

    load();

  }, [load]);



  const remove = (p: ProgramSummary) => {

    confirmAction("Delete program?", p.name, async () => {

      try {

        await deleteProgram(p.id);

        await load();

        onSaved("Program deleted.");

      } catch (err) {

        showAlert("Error", err instanceof Error ? err.message : "Could not delete.");

      }

    });

  };



  return (

    <Card>

      <SettingsSectionHeader

        title="Workout programs"

        actions={

          <PrimaryButton

            title="New program"

            onPress={() => router.push("/workout-program-editor")}

          />

        }

      />

      <MutedText style={{ marginTop: 8 }}>

        Build ordered workout days, rest days, exercises, sets and rep ranges.

      </MutedText>

      <View style={styles.list}>

        {programs.map((p) => (

          <View key={p.id} style={styles.row}>

            <View style={{ flex: 1 }}>

              <Text style={{ fontWeight: "700" }}>{p.name}</Text>

              <MutedText>

                {p.dayCount} day{p.dayCount === 1 ? "" : "s"}

                {p.isActive ? " · Default" : ""}

              </MutedText>

            </View>

            <GhostButton

              title="Edit"

              onPress={() =>

                router.push({ pathname: "/workout-program-editor", params: { programId: String(p.id) } })

              }

            />

            <GhostButton title="Delete" onPress={() => remove(p)} />

          </View>

        ))}

      </View>

      {hint ? <MutedText error>{hint}</MutedText> : null}

    </Card>

  );

}



const styles = StyleSheet.create({

  list: { marginTop: 12, gap: 10 },

  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },

});

