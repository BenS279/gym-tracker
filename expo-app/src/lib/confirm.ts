import { Alert, Platform } from "react-native";

export function confirmAction(
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
  options?: { confirmLabel?: string }
): void {
  if (Platform.OS === "web") {
    const prompt = message ? `${title}\n\n${message}` : title;
    if (typeof globalThis !== "undefined" && globalThis.confirm?.(prompt)) {
      void Promise.resolve(onConfirm());
    }
    return;
  }

  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    {
      text: options?.confirmLabel ?? "Delete",
      style: "destructive",
      onPress: () => {
        void Promise.resolve(onConfirm());
      },
    },
  ]);
}

export function showAlert(title: string, message?: string): void {
  if (Platform.OS === "web") {
    globalThis.alert?.(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}
