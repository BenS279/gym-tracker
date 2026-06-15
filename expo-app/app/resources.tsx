import React, { useCallback, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../src/api/client";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { SectionTitle } from "../src/components/SectionTitle";
import { useAuth } from "../src/theme/AuthContext";
import { useColors } from "../src/theme/ThemeContext";

interface ResourceItem {
  id: string;
  title: string;
  description: string | null;
  url: string;
  kind: "link" | "document";
}

export default function ResourcesScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const [coachName, setCoachName] = useState("Your coach");
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<{ coachName: string; resources: ResourceItem[] }>(
        "/coach-resources.php"
      );
      setCoachName(data.coachName);
      setResources(data.resources || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load resources.");
      setResources([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const openResource = (url: string) => {
    void Linking.openURL(url).catch(() => {
      setError("Could not open link.");
    });
  };

  return (
    <Screen>
      <AppHeader title="Resources" subtitle={`Materials from ${coachName}`} back />

      {!user?.coaching?.isCoached ? (
        <Card>
          <MutedText>
            Link to a coach from Profile → Coaching to access shared resources.
          </MutedText>
        </Card>
      ) : loading ? (
        <Card>
          <MutedText>Loading resources…</MutedText>
        </Card>
      ) : error ? (
        <Card>
          <MutedText error>{error}</MutedText>
          <PrimaryButton title="Try again" onPress={() => void load()} style={{ marginTop: 12 }} />
        </Card>
      ) : resources.length === 0 ? (
        <Card>
          <MutedText>Your coach has not shared any resources yet.</MutedText>
        </Card>
      ) : (
        resources.map((item) => (
          <Card key={item.id}>
            <Pressable
              onPress={() => openResource(item.url)}
              style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
            >
              <View style={styles.row}>
                <View style={[styles.iconWrap, { backgroundColor: `${colors.accent}18` }]}>
                  <Ionicons
                    name={item.kind === "document" ? "document-text-outline" : "link-outline"}
                    size={20}
                    color={colors.accent}
                  />
                </View>
                <View style={styles.copy}>
                  <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
                  {item.description ? <MutedText>{item.description}</MutedText> : null}
                  <Text style={{ color: colors.accent, fontSize: 13, marginTop: 4 }}>Open</Text>
                </View>
              </View>
            </Pressable>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: "700" },
});
