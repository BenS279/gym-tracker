import React, { useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { PrimaryButton } from "../PrimaryButton";
import { MutedText } from "../MutedText";
import { useNotifications } from "../../theme/NotificationContext";
import { useTheme } from "../../theme/ThemeContext";
import { isStandalonePwa } from "../../lib/webPush";

export function PushNotificationsSection() {
  const { colors } = useTheme();
  const { webPushStatus, enableWebPush } = useNotifications();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (Platform.OS !== "web" || !webPushStatus.supported) {
    return null;
  }

  async function onEnable() {
    setBusy(true);
    setMessage("");
    try {
      const result = await enableWebPush();
      if (result === "granted") {
        setMessage("Lock-screen notifications are enabled.");
      } else if (result === "denied") {
        setMessage("Permission denied. Enable notifications in your browser or iOS Settings.");
      } else if (result === "skipped") {
        setMessage(
          isStandalonePwa()
            ? "Push is not configured on the server yet."
            : "Add this app to your home screen first, then enable notifications here."
        );
      }
    } catch {
      setMessage("Could not enable notifications. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const enabled = webPushStatus.permission === "granted" && webPushStatus.subscribed;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: colors.text }]}>Lock-screen notifications</Text>
      <MutedText style={styles.body}>
        {isStandalonePwa()
          ? "Get check-in reminders and coach messages on your lock screen and as banners at the top of your screen."
          : "On iPhone, open this site in Safari, tap Share, then Add to Home Screen. Open the app from your home screen, then enable notifications below."}
      </MutedText>
      {enabled ? (
        <MutedText style={styles.ok}>Notifications are enabled for this device.</MutedText>
      ) : (
        <PrimaryButton
          title={busy ? "Enabling…" : "Enable notifications"}
          onPress={() => void onEnable()}
          disabled={busy}
        />
      )}
      {message ? <MutedText style={styles.message}>{message}</MutedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
    marginTop: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
  },
  body: {
    lineHeight: 20,
  },
  ok: {
    color: "#22c55e",
  },
  message: {
    lineHeight: 18,
  },
});
