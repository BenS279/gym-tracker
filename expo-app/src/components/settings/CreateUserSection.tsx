import React, { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { apiFetch } from "../../api/client";
import { useAuth } from "../../theme/AuthContext";
import { Card } from "../Card";
import { FormInput } from "../FormInput";
import { MutedText } from "../MutedText";
import { PrimaryButton } from "../PrimaryButton";
import { SectionTitle } from "../SectionTitle";

interface CreateUserResponse {
  user: { id: string; username: string; displayName: string };
}

export function CreateUserSection() {
  const { user } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user?.username !== "dev") {
    return null;
  }

  const submit = async () => {
    const u = username.trim().toLowerCase();
    if (!u || !password) {
      Alert.alert("Missing fields", "Enter a username and password.");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch<CreateUserResponse>("/auth/users", {
        method: "POST",
        body: { username: u, password },
      });
      setUsername("");
      setPassword("");
      Alert.alert("Account created", `User "${u}" can sign in now.`);
    } catch (err) {
      Alert.alert(
        "Could not create user",
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <SectionTitle style={{ marginBottom: 8 }}>Create test account</SectionTitle>
      <MutedText>
        Add a username and password for friends to try the app. Only visible while signed
        in as dev.
      </MutedText>

      <View style={styles.form}>
        <FormInput
          label="Username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <FormInput
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
        />
        <PrimaryButton
          title={submitting ? "Creating…" : "Create account"}
          onPress={submit}
          disabled={submitting || !username.trim() || !password}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { marginTop: 14, gap: 10 },
});
