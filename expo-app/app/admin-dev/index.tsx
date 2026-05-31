import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Linking, Platform, Text, View } from "react-native";
import { adminPanelUrl } from "../../src/lib/adminPanelUrl";

/** Dev-only Expo route — redirects to Vite/API admin. Not exported to production /admin. */
export default function AdminDevRedirectScreen() {
  const router = useRouter();
  const url = adminPanelUrl();

  useEffect(() => {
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
  }, [router, url]);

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
