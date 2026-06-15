import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MessageAvatar } from "../src/components/MessageAvatar";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { Screen } from "../src/components/Screen";
import { apiFetch } from "../src/api/client";
import { useAuth } from "../src/theme/AuthContext";
import { useTheme } from "../src/theme/ThemeContext";

interface Message {
  id: number;
  body: string;
  createdAt: string;
  isMine: boolean;
  senderName?: string;
  senderAvatarUrl?: string | null;
}

const IMESSAGE_BLUE = "#007AFF";
const POLL_MS = 3_000;

function iMessagePalette(mode: "light" | "dark") {
  if (mode === "light") {
    return {
      headerBorder: "rgba(60, 60, 67, 0.18)",
      headerBg: "#F9F9F9",
      threadBg: "#FFFFFF",
      composerBar: "#F2F2F7",
      inputBg: "#FFFFFF",
      inputBorder: "rgba(60, 60, 67, 0.16)",
      receivedBubble: "#E9E9EB",
      receivedText: "#000000",
      placeholder: "#8E8E93",
      sendDisabled: "#C7C7CC",
    };
  }
  return {
    headerBorder: "rgba(84, 84, 88, 0.65)",
    headerBg: "#1C1C1E",
    threadBg: "#000000",
    composerBar: "#1C1C1E",
    inputBg: "#2C2C2E",
    inputBorder: "rgba(84, 84, 88, 0.65)",
    receivedBubble: "#3A3A3C",
    receivedText: "#FFFFFF",
    placeholder: "#8E8E93",
    sendDisabled: "#48484A",
  };
}

export default function MessagingScreen() {
  const { settings } = useTheme();
  const palette = iMessagePalette(settings.mode);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [coachName, setCoachName] = useState("Your coach");
  const [coachAvatarUrl, setCoachAvatarUrl] = useState<string | null>(null);
  const [clientAvatarUrl, setClientAvatarUrl] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<ScrollView>(null);
  const focusedRef = useRef(true);

  const scrollToBottom = useCallback((animated = true) => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated });
    });
  }, []);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    if (!silent) setError("");
    try {
      const data = await apiFetch<{
        coachName: string;
        coachAvatarUrl?: string | null;
        clientAvatarUrl?: string | null;
        messages: Message[];
      }>("/messages.php");
      setCoachName(data.coachName);
      setCoachAvatarUrl(data.coachAvatarUrl ?? null);
      setClientAvatarUrl(data.clientAvatarUrl ?? user?.avatarDataUrl ?? null);
      setMessages(data.messages);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Could not load messages.");
        setMessages([]);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user?.avatarDataUrl]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      void load();
      const timer = setInterval(() => {
        if (focusedRef.current) void load(true);
      }, POLL_MS);
      return () => {
        focusedRef.current = false;
        clearInterval(timer);
      };
    }, [load])
  );

  useEffect(() => {
    if (!loading && messages.length > 0) {
      scrollToBottom(false);
    }
  }, [loading, messages.length, scrollToBottom]);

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
      scrollToBottom(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  if (!user?.coaching?.isCoached) {
    return (
      <Screen centered>
        <View style={styles.unlinkedHeader}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={28} color={palette.receivedText} />
          </Pressable>
          <Text style={[styles.unlinkedTitle, { color: palette.receivedText }]}>Messages</Text>
          <View style={styles.headerSpacer} />
        </View>
        <Card>
          <MutedText>Link to a coach from Profile → Coaching to use messaging.</MutedText>
        </Card>
      </Screen>
    );
  }

  const canSend = draft.trim().length > 0 && !sending;
  const clientName = user.displayName?.trim() || user.username;

  return (
    <Screen
      scroll={false}
      hideTabBar
      contentStyle={styles.screenContent}
      style={{ backgroundColor: palette.threadBg }}
    >
      <View style={[styles.chatRoot, { backgroundColor: palette.threadBg }]}>
        <View
          style={[
            styles.header,
            {
              backgroundColor: palette.headerBg,
              borderBottomColor: palette.headerBorder,
              paddingTop: 8,
            },
          ]}
        >
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
            style={styles.headerSide}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={28} color={IMESSAGE_BLUE} />
          </Pressable>
          <View style={styles.headerCenter}>
            <MessageAvatar name={coachName} photoUrl={coachAvatarUrl} size={36} />
            <Text style={[styles.headerTitle, { color: palette.receivedText }]} numberOfLines={1}>
              {coachName}
            </Text>
          </View>
          <View style={styles.headerSide} />
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
        >
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={[
              styles.thread,
              messages.length === 0 && !loading ? styles.threadEmpty : null,
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollToBottom(false)}
          >
            {loading ? (
              <Text style={[styles.emptyText, { color: palette.placeholder }]}>Loading…</Text>
            ) : messages.length === 0 ? (
              <Text style={[styles.emptyText, { color: palette.placeholder }]}>
                No messages yet. Say hello to your coach.
              </Text>
            ) : (
              messages.map((m, index) => {
                const prev = messages[index - 1];
                const next = messages[index + 1];
                const isFirstInGroup = !prev || prev.isMine !== m.isMine;
                const isLastInGroup = !next || next.isMine !== m.isMine;
                const avatarName = m.isMine
                  ? clientName
                  : m.senderName ?? coachName;
                const avatarUrl = m.isMine
                  ? m.senderAvatarUrl ?? clientAvatarUrl ?? user.avatarDataUrl
                  : m.senderAvatarUrl ?? coachAvatarUrl;

                return (
                  <View
                    key={m.id}
                    style={[
                      styles.bubbleRow,
                      m.isMine ? styles.rowMine : styles.rowTheirs,
                      isFirstInGroup ? styles.gapLarge : styles.gapSmall,
                    ]}
                  >
                    {!m.isMine ? (
                      <MessageAvatar name={avatarName} photoUrl={avatarUrl} size={28} />
                    ) : (
                      <View style={styles.avatarSpacer} />
                    )}
                    <View
                      style={[
                        styles.bubble,
                        m.isMine ? styles.bubbleMine : styles.bubbleTheirs,
                        m.isMine
                          ? {
                              backgroundColor: IMESSAGE_BLUE,
                              borderBottomRightRadius: isLastInGroup ? 4 : 18,
                            }
                          : {
                              backgroundColor: palette.receivedBubble,
                              borderBottomLeftRadius: isLastInGroup ? 4 : 18,
                            },
                      ]}
                    >
                      <Text
                        style={[
                          styles.bubbleText,
                          { color: m.isMine ? "#FFFFFF" : palette.receivedText },
                        ]}
                      >
                        {m.body}
                      </Text>
                    </View>
                    {m.isMine ? (
                      <MessageAvatar name={avatarName} photoUrl={avatarUrl} size={28} />
                    ) : (
                      <View style={styles.avatarSpacer} />
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>

          {error ? (
            <Text style={[styles.error, { color: "#FF3B30" }]}>{error}</Text>
          ) : null}

          <View
            style={[
              styles.composerBar,
              {
                backgroundColor: palette.composerBar,
                borderTopColor: palette.headerBorder,
                paddingBottom: Math.max(insets.bottom, 8),
              },
            ]}
          >
            <View
              style={[
                styles.inputShell,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: palette.inputBorder,
                },
              ]}
            >
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder=""
                placeholderTextColor={palette.placeholder}
                style={[styles.input, { color: palette.receivedText }]}
                editable={!sending}
                multiline
                maxLength={4000}
                blurOnSubmit={false}
                returnKeyType="default"
                textAlignVertical="center"
              />
              <Pressable
                onPress={send}
                disabled={!canSend}
                style={[
                  styles.sendButton,
                  { backgroundColor: canSend ? IMESSAGE_BLUE : palette.sendDisabled },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Send message"
              >
                <Text style={styles.sendButtonText}>Send</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    gap: 0,
    flex: 1,
  },
  chatRoot: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 10,
    paddingHorizontal: 8,
  },
  headerSide: {
    width: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    gap: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  headerSpacer: {
    width: 44,
  },
  unlinkedHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  unlinkedTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
  },
  thread: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  threadEmpty: {
    justifyContent: "center",
  },
  emptyText: {
    textAlign: "center",
    fontSize: 15,
  },
  bubbleRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  rowMine: {
    justifyContent: "flex-end",
  },
  rowTheirs: {
    justifyContent: "flex-start",
  },
  avatarSpacer: {
    width: 28,
  },
  gapLarge: {
    marginTop: 10,
  },
  gapSmall: {
    marginTop: 2,
  },
  bubble: {
    maxWidth: "68%",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  bubbleMine: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  bubbleTheirs: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  bubbleText: {
    fontSize: 17,
    lineHeight: 22,
  },
  composerBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  inputShell: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    minHeight: 44,
  },
  input: {
    flex: 1,
    fontSize: 17,
    lineHeight: 22,
    maxHeight: 120,
    paddingTop: Platform.OS === "ios" ? 6 : 4,
    paddingBottom: Platform.OS === "ios" ? 6 : 4,
  },
  sendButton: {
    minWidth: 56,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginBottom: 2,
  },
  sendButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  error: {
    paddingHorizontal: 16,
    paddingBottom: 4,
    fontSize: 13,
    textAlign: "center",
  },
});
