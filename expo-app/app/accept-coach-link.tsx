import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { apiFetch } from "../src/api/client";
import { useAuth } from "../src/theme/AuthContext";
import { useColors } from "../src/theme/ThemeContext";
import { radialPageBackground } from "../src/theme/legacyStyles";
import { MutedText } from "../src/components/MutedText";

type Preview = {
  coachDisplayName: string;
  clientDisplayName: string;
  expired: boolean;
};

export default function AcceptCoachLinkScreen() {
  const colors = useColors();
  const router = useRouter();
  const { user } = useAuth();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const linkToken = String(token ?? "").trim();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [coachName, setCoachName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!linkToken) {
      setLoadingPreview(false);
      setError("Missing link token. Use the link from your email.");
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingPreview(true);
      setError("");
      try {
        const data = await apiFetch<Preview>(
          `/auth/coach-link-request?token=${encodeURIComponent(linkToken)}`
        );
        if (!cancelled) {
          setPreview(data);
          if (data.expired) {
            setError("This link has expired. Ask your coach to send a new request.");
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "This link is invalid.");
        }
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [linkToken]);

  const accept = async () => {
    if (!linkToken || preview?.expired) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await apiFetch<{ coachDisplayName: string }>("/auth/accept-coach-link", {
        method: "POST",
        body: { token: linkToken },
      });
      setCoachName(result.coachDisplayName);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept this request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingPreview) {
    return (
      <View style={[styles.screen, styles.centered, radialPageBackground(colors.bg, colors.gradientStart)]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (done) {
    return (
      <View style={[styles.screen, styles.centered, radialPageBackground(colors.bg, colors.gradientStart)]}>
        <Text style={[styles.title, { color: colors.text }]}>You&apos;re connected</Text>
        <MutedText style={styles.subtitle}>
          {coachName || preview?.coachDisplayName || "Your coach"} is now linked to your account.
        </MutedText>
        <Pressable
          onPress={() => router.replace(user ? "/(tabs)" : "/login")}
          style={[styles.button, { backgroundColor: colors.buttonBg, marginTop: 16 }]}
        >
          <Text style={[styles.buttonText, { color: colors.buttonText }]}>
            {user ? "Continue to app" : "Sign in"}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.screen, radialPageBackground(colors.bg, colors.gradientStart)]}>
      <View style={styles.inner}>
        <Text style={[styles.title, { color: colors.text }]}>Coach connection request</Text>
        {preview && !preview.expired ? (
          <MutedText style={styles.subtitle}>
            Hi {preview.clientDisplayName}, {preview.coachDisplayName} wants to add you to their coaching
            roster on YourPT.app. Approve only if you know this coach.
          </MutedText>
        ) : !error ? (
          <MutedText style={styles.subtitle}>Review the request below.</MutedText>
        ) : null}

        <View style={[styles.form, { backgroundColor: colors.panel, borderColor: colors.border }]}>
          {error ? (
            <MutedText error>{error}</MutedText>
          ) : preview && !preview.expired ? (
            <>
              <Pressable
                onPress={accept}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.button,
                  {
                    backgroundColor: colors.buttonBg,
                    opacity: submitting ? 0.6 : pressed ? 0.9 : 1,
                  },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.buttonText} />
                ) : (
                  <Text style={[styles.buttonText, { color: colors.buttonText }]}>Accept connection</Text>
                )}
              </Pressable>
              <MutedText style={{ textAlign: "center", marginTop: 8 }}>
                Not expecting this?{" "}
                <Link href="/login" style={{ color: colors.accent }}>
                  Sign in
                </Link>{" "}
                and ignore the email.
              </MutedText>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  centered: {
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  inner: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
  },
  subtitle: { textAlign: "center", marginBottom: 8 },
  form: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  button: {
    marginTop: 8,
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  buttonText: { fontSize: 16, fontWeight: "700" },
});
