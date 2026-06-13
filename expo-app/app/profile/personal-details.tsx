import React, { useCallback, useEffect, useState } from "react";
import { Image, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { AppHeader } from "../../src/components/AppHeader";
import { Card } from "../../src/components/Card";
import { GhostButton } from "../../src/components/GhostButton";
import { MutedText } from "../../src/components/MutedText";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { Screen } from "../../src/components/Screen";
import { SectionTitle } from "../../src/components/SectionTitle";
import { apiFetch } from "../../src/api/client";
import type { MeResponse } from "../../src/lib/authTypes";
import { useAuth } from "../../src/theme/AuthContext";
import { useTheme } from "../../src/theme/ThemeContext";

const MAX_AVATAR_CHARS = 120_000;

async function compressAvatarWeb(dataUrl: string): Promise<string> {
  if (Platform.OS !== "web" || typeof document === "undefined") return dataUrl;
  return new Promise((resolve, reject) => {
    const img = document.createElement("img");
    img.onload = () => {
      const scale = Math.min(1, 256 / Math.max(img.width, img.height, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => reject(new Error("Could not read image."));
    img.src = dataUrl;
  });
}

export default function PersonalDetailsScreen() {
  const { colors } = useTheme();
  const { user, refreshUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatarDataUrl ?? null);
  const [avatarDirty, setAvatarDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName ?? "");
    setAvatarPreview(user?.avatarDataUrl ?? null);
    setAvatarDirty(false);
  }, [user?.displayName, user?.avatarDataUrl]);

  const pickPhoto = useCallback(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      setHint("Photo upload is available on web for now.");
      setError(true);
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        void (async () => {
          try {
            const raw = typeof reader.result === "string" ? reader.result : null;
            if (!raw) return;
            const compressed = await compressAvatarWeb(raw);
            if (compressed.length > MAX_AVATAR_CHARS) {
              setError(true);
              setHint("Photo is too large. Choose a smaller image.");
              return;
            }
            setAvatarPreview(compressed);
            setAvatarDirty(true);
            setHint("");
            setError(false);
          } catch {
            setError(true);
            setHint("Could not read that image.");
          }
        })();
      };
      reader.readAsDataURL(file);
    };
    input.click();
  }, []);

  const removePhoto = useCallback(() => {
    setAvatarPreview(null);
    setAvatarDirty(true);
    setHint("");
    setError(false);
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    setHint("");
    setError(false);
    try {
      const body: Record<string, unknown> = { displayName: displayName.trim() };
      if (avatarDirty) {
        body.avatarDataUrl = avatarPreview;
      }
      await apiFetch<MeResponse>("/auth/me", {
        method: "PATCH",
        body,
      });
      await refreshUser();
      setAvatarDirty(false);
      setHint("Personal details saved.");
    } catch (err) {
      setError(true);
      setHint(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }, [avatarDirty, avatarPreview, displayName, refreshUser]);

  return (
    <Screen centered>
      <AppHeader
        title="Personal details"
        subtitle="How your name and photo appear in the app."
        back
        showSettings={false}
        showNotifications={false}
      />

      <Card>
        <SectionTitle>Profile</SectionTitle>

        <View style={styles.photoRow}>
          {avatarPreview ? (
            <Image source={{ uri: avatarPreview }} style={styles.photo} />
          ) : (
            <View style={[styles.photo, styles.photoFallback, { backgroundColor: `${colors.accent}22` }]}>
              <Text style={{ color: colors.accent, fontSize: 28, fontWeight: "700" }}>
                {(displayName.trim()[0] ?? "?").toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.photoActions}>
            <PrimaryButton title="Choose photo" onPress={pickPhoto} />
            {avatarPreview ? (
              <GhostButton title="Remove photo" onPress={removePhoto} style={{ marginTop: 8 }} />
            ) : null}
            <MutedText style={{ marginTop: 8, fontSize: 12 }}>
              JPEG, PNG, or WebP. Native photo picker coming in a future update.
            </MutedText>
          </View>
        </View>

        <Text style={[styles.label, { color: colors.muted }]}>Display name</Text>
        <TextInput
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="words"
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
        />

        <Text style={[styles.label, { color: colors.muted, marginTop: 14 }]}>Username</Text>
        <View style={[styles.readOnly, { borderColor: colors.border, backgroundColor: colors.pillBg }]}>
          <Text style={{ color: colors.text }}>{user?.username ?? "—"}</Text>
        </View>
        <MutedText style={styles.help}>Username is used to sign in and cannot be changed here.</MutedText>

        <PrimaryButton
          title={saving ? "Saving…" : "Save changes"}
          onPress={save}
          disabled={saving || !displayName.trim()}
          style={{ marginTop: 16 }}
        />
        {hint ? (
          <MutedText error={error} style={{ marginTop: 10 }}>
            {hint}
          </MutedText>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photoRow: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
    marginBottom: 16,
  },
  photo: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  photoFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  photoActions: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  readOnly: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  help: {
    marginTop: 6,
    fontSize: 12,
  },
});
