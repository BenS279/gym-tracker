import React from "react";
import { StyleSheet, View } from "react-native";
import { Card } from "../Card";
import { MutedText } from "../MutedText";
import { NavCard } from "../NavCard";
import { SectionTitle } from "../SectionTitle";

export function MealsLinksSection() {
  return (
    <Card>
      <SectionTitle style={{ marginBottom: 8 }}>Meals</SectionTitle>
      <MutedText>
        Edit training and rest day meals on one screen. Use the toggle at the top to switch day
        type.
      </MutedText>
      <View style={styles.nav}>
        <NavCard
          href="/nutrition-plans"
          title="Nutrition Plans"
          description="Training and rest day meal plans."
          icon="nutrition-outline"
          iconColor="blue"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  nav: { marginTop: 12 },
});
