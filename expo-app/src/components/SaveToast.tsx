import React, { useEffect } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { useColors } from "../theme/ThemeContext";

interface SaveToastProps {
  visible: boolean;
  title?: string;
  message: string;
  onHide: () => void;
}

export function SaveToast({ visible, title = "Saved", message, onHide }: SaveToastProps) {
  const colors = useColors();

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(onHide, 1500);
    return () => clearTimeout(timer);
  }, [visible, onHide]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onHide}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.dialog,
            { backgroundColor: colors.panel, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.message, { color: colors.muted }]}>{message}</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  dialog: {
    width: "100%",
    maxWidth: 320,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 8,
  },
  title: { fontSize: 18, fontWeight: "700" },
  message: { fontSize: 15, lineHeight: 22 },
});
