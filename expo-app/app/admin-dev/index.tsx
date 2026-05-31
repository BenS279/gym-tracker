import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Platform, Text, View } from "react-native";
import { adminPanelUrl } from "../../src/lib/adminPanelUrl";

function samePathRedirect(url: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const target = new URL(url, window.location.href);
    return (
      target.origin === window.location.origin &&
      target.pathname.replace(/\/$/, "") === window.location.pathname.replace(/\/$/, "")
    );
  } catch {
    return false;
  }
}

/** Dev-only Expo route — redirects to Vite/API admin. Not exported to production /admin. */
export default function AdminDevRedirectScreen() {
  const router = useRouter();
  const url = adminPanelUrl();
  const [loopDetected] = useState(() => Platform.OS === "web" && samePathRedirect(url));

  useEffect(() => {
    if (loopDetected) return;

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.location.replace(url);
      return;
    }

    Linking.openURL(url).finally(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(tabs)");
      }
    });
  }, [router, url, loopDetected]);

  if (loopDetected) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0f1419",
          padding: 24,
        }}
      >
        <Text style={{ color: "#e8a317", fontSize: 16, fontWeight: "600", textAlign: "center" }}>
          Admin panel not available here
        </Text>
        <Text style={{ color: "#8fa3b8", marginTop: 12, textAlign: "center", lineHeight: 20 }}>
          This URL should serve the bundled admin SPA, not the member app. Redeploy with{" "}
          <Text style={{ color: "#c5d4e0" }}>npm run export:web:prod</Text> and remove{" "}
          <Text style={{ color: "#c5d4e0" }}>EXPO_PUBLIC_ADMIN_URL</Text> from the static-site
          build env.
        </Text>
      </View>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#0f1419",
        padding: 24,
      }}
    >
      <ActivityIndicator color="#e8a317" size="large" />
      <Text style={{ color: "#8fa3b8", marginTop: 16, textAlign: "center" }}>
        {Platform.OS === "web"
          ? "Redirecting to admin panel…"
          : "Opening admin panel in your browser…"}
      </Text>
    </View>
  );
}
