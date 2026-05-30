import React, { useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { parseISO, toISO } from "../lib/date";
import { useColors } from "../theme/ThemeContext";

interface CheckInDateFieldProps {
  value: string;
  maxDate: string;
  onChange: (iso: string) => void;
}

function parseValue(iso: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return parseISO(iso);
  }
  return new Date();
}

function isoFromDate(date: Date): string {
  return toISO(
    new Date(date.getFullYear(), date.getMonth(), date.getDate())
  );
}

export function CheckInDateField({ value, maxDate, onChange }: CheckInDateFieldProps) {
  const colors = useColors();
  const [showPicker, setShowPicker] = useState(false);
  const max = maxDate ? parseISO(maxDate) : new Date();

  if (Platform.OS === "web") {
    return (
      <View style={styles.webWrap}>
        {/* @ts-expect-error RN Web date input */}
        <input
          type="date"
          value={value}
          max={maxDate}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          style={{
            width: "100%",
            minHeight: 48,
            borderRadius: 12,
            border: `1px solid ${colors.border}`,
            backgroundColor: colors.inputBg,
            color: colors.text,
            padding: "12px 14px",
            fontSize: 16,
            boxSizing: "border-box",
          }}
        />
      </View>
    );
  }

  const onPickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") {
      setShowPicker(false);
    }
    if (event.type === "dismissed" || !selected) return;
    onChange(isoFromDate(selected));
  };

  return (
    <View>
      <Pressable
        onPress={() => setShowPicker(true)}
        style={[
          styles.nativeField,
          {
            backgroundColor: colors.inputBg,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={{ color: value ? colors.text : colors.muted, fontSize: 16 }}>
          {value || "Select date"}
        </Text>
      </Pressable>

      {Platform.OS === "ios" ? (
        <Modal visible={showPicker} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: colors.panel }]}>
              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => {
                    setShowPicker(false);
                  }}
                >
                  <Text style={{ color: colors.navAccent, fontWeight: "600" }}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={parseValue(value)}
                mode="date"
                display="spinner"
                maximumDate={max}
                onChange={onPickerChange}
              />
            </View>
          </View>
        </Modal>
      ) : showPicker ? (
        <DateTimePicker
          value={parseValue(value)}
          mode="date"
          display="default"
          maximumDate={max}
          onChange={onPickerChange}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  webWrap: { width: "100%" },
  nativeField: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    minHeight: 48,
    justifyContent: "center",
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalSheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 24,
  },
  modalActions: {
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 12,
  },
});
