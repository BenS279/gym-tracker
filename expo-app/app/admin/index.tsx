import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Linking, Platform, Text, View } from "react-native";
import { adminPanelUrl } from "../../src/lib/adminPanelUrl";

export default function AdminPanelScreen() {
  const router = useRouter();
  const url = adminPanelUrl();

  useEffect(() => {
    if (Platform.OS !== "web") {
      Linking.openURL(url).finally(() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace("/(tabs)");
        }
      });
    }
  }, [router, url]);

  if (Platform.OS === "web") {
    return (
      <View style={{ flex: 1, backgroundColor: "#0f1419" }}>
        <iframe
          title="Gym Tracker Admin"
          src={url}
          style={{
            border: "none",
            width: "100%",
            height: "100%",
            display: "block",
          }}
        />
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
        Opening admin panel in your browser…
      </Text>
    </View>
  );
}
