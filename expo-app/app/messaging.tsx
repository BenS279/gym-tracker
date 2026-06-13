import React, { useCallback, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { apiFetch } from "../src/api/client";
import { useAuth } from "../src/theme/AuthContext";
import { useTheme } from "../src/theme/ThemeContext";

interface Message {
  id: number;
  body: string;
  createdAt: string;
  isMine: boolean;
}

export default function MessagingScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [coachName, setCoachName] = useState("Your coach");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<{
        coachName: string;
        messages: Message[];
      }>("/messages.php");
      setCoachName(data.coachName);
      setMessages(data.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load messages.");
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function send() {
    if (!draft.trim()) return;
    setSending(true);
    setError("");
    try {
      const data = await apiFetch<{ message: Message }>("/messages.php", {
        method: "POST",
        body: { body: draft.trim() },
      });
      setMessages((prev) => [...prev, data.message]);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  if (!user?.coaching?.isCoached) {
    return (
      <Screen centered>
        <AppHeader title="Messages" subtitle="Chat with your coach." back showNotifications={false} />
        <Card>
          <MutedText>
            Link to a coach from Profile → Coaching to use messaging.
          </MutedText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <AppHeader
        title="Messages"
        subtitle={coachName}
        back
        showSettings={false}
        showNotifications={false}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.thread}>
          {loading ? (
            <MutedText>Loading…</MutedText>
          ) : messages.length === 0 ? (
            <MutedText>No messages yet. Say hello to your coach.</MutedText>
          ) : (
            messages.map((m) => (
              <View
                key={m.id}
                style={[
                  styles.bubble,
                  m.isMine ? styles.mine : styles.theirs,
                  {
                    backgroundColor: m.isMine ? colors.accent : colors.panel,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={{ color: m.isMine ? "#fff" : colors.text }}>{m.body}</Text>
              </View>
            ))
          )}
        </ScrollView>
        {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
        <View style={[styles.composer, { borderTopColor: colors.border }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Type a message…"
            placeholderTextColor={colors.muted}
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
            ]}
            editable={!sending}
          />
          <PrimaryButton title={sending ? "…" : "Send"} onPress={send} disabled={sending || !draft.trim()} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  thread: {
    padding: 16,
    gap: 10,
    flexGrow: 1,
  },
  bubble: {
    maxWidth: "85%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  mine: {
    alignSelf: "flex-end",
  },
  theirs: {
    alignSelf: "flex-start",
  },
  composer: {
    padding: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
  },
  error: {
    paddingHorizontal: 16,
    fontSize: 13,
  },
});
