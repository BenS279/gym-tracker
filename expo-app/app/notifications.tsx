import React, { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppHeader } from "../src/components/AppHeader";
import { Card } from "../src/components/Card";
import { MutedText } from "../src/components/MutedText";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { Screen } from "../src/components/Screen";
import { apiFetch } from "../src/api/client";
import { navigateFromNotification } from "../src/lib/notificationNavigation";
import { useTheme } from "../src/theme/ThemeContext";
import { useNotifications } from "../src/theme/NotificationContext";

interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
}

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const { refreshUnreadCount, clearUnreadCount } = useNotifications();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<{
        notifications: NotificationItem[];
        unreadCount: number;
      }>("/notifications.php");
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
      if (data.unreadCount === 0) {
        clearUnreadCount();
      } else {
        void refreshUnreadCount();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [clearUnreadCount, refreshUnreadCount]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAllRead() {
    setBusy(true);
    try {
      await apiFetch("/notifications.php", { method: "PATCH", body: { all: true } });
      clearUnreadCount();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update notifications.");
    } finally {
      setBusy(false);
    }
  }

  function openItem(item: NotificationItem) {
    void (async () => {
      try {
        await apiFetch("/notifications.php", {
          method: "PATCH",
          body: { ids: [item.id] },
        });
      } catch {
        /* ignore */
      }
      if (!navigateFromNotification(item.linkPath)) {
        await load();
      }
    })();
  }

  return (
    <Screen>
      <AppHeader title="Notifications" subtitle="Updates from your coach." back showNotifications={false} />
      {unreadCount > 0 ? (
        <PrimaryButton
          title={busy ? "Updating…" : "Mark all as read"}
          onPress={markAllRead}
          disabled={busy}
          style={{ marginBottom: 12 }}
        />
      ) : null}
      {loading ? (
        <MutedText>Loading…</MutedText>
      ) : error ? (
        <Text style={{ color: colors.danger }}>{error}</Text>
      ) : items.length === 0 ? (
        <Card>
          <MutedText>No notifications yet. New messages and coach updates will appear here.</MutedText>
        </Card>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => openItem(item)}
              style={[
                styles.row,
                {
                  backgroundColor: colors.panel,
                  borderColor: colors.border,
                  opacity: item.readAt ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
              {item.body ? <MutedText>{item.body}</MutedText> : null}
              <MutedText style={styles.when}>{formatWhen(item.createdAt)}</MutedText>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
    paddingBottom: 24,
  },
  row: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: "600",
  },
  when: {
    marginTop: 4,
    fontSize: 12,
  },
});
