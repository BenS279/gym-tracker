import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "./Card";
import { MutedText } from "./MutedText";
import {
  formatWeeklyRateBadge,
  formatWeighInValue,
  type WeighInLogbookMonth,
  type WeighInLogbookRow,
} from "../lib/weighInLogbook";
import { useColors } from "../theme/ThemeContext";

function WeeklyRateBadge({ rateDisplay }: { rateDisplay: number }) {
  const isGain = rateDisplay > 0;
  return (
    <View style={[styles.badge, isGain ? styles.badgeGain : styles.badgeLoss]}>
      <Ionicons
        name={isGain ? "arrow-up" : "arrow-down"}
        size={11}
        color={isGain ? "#991b1b" : "#047857"}
      />
      <Text style={[styles.badgeText, isGain ? styles.badgeTextGain : styles.badgeTextLoss]}>
        {formatWeeklyRateBadge(rateDisplay)}
      </Text>
    </View>
  );
}

function LogbookRow({ row, showDivider }: { row: WeighInLogbookRow; showDivider: boolean }) {
  const colors = useColors();

  return (
    <View
      style={[
        styles.row,
        showDivider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
      ]}
    >
      <View style={[styles.cell, styles.dateCell]}>
        <Text style={[styles.dayNumber, { color: colors.text }]}>{row.dayOfMonth}</Text>
        <Text style={[styles.weekday, { color: colors.muted }]}>{row.weekdayShort}</Text>
      </View>
      <View style={[styles.cell, styles.valueCell]}>
        <Text style={[styles.value, { color: colors.text }]}>
          {formatWeighInValue(row.recordedDisplay)}
        </Text>
      </View>
      <View style={[styles.cell, styles.valueCell]}>
        <Text style={[styles.value, { color: colors.text }]}>
          {formatWeighInValue(row.movingAverageDisplay)}
        </Text>
      </View>
      <View style={[styles.cell, styles.rateCell]}>
        {row.weeklyRateDisplay != null ? (
          <WeeklyRateBadge rateDisplay={row.weeklyRateDisplay} />
        ) : null}
      </View>
      <View style={[styles.cell, styles.notesCell]}>
        {row.notes ? (
          <Text style={[styles.notes, { color: colors.muted }]} numberOfLines={2}>
            {row.notes}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function LogbookHeader() {
  const colors = useColors();

  return (
    <View style={styles.headerRow}>
      <Text style={[styles.headerCell, styles.dateCell, { color: colors.muted }]}>Date</Text>
      <Text style={[styles.headerCell, styles.valueCell, { color: colors.muted }]}>Recorded</Text>
      <Text style={[styles.headerCell, styles.avgCell, { color: colors.muted }]}>Moving{"\n"}Average</Text>
      <Text style={[styles.headerCell, styles.rateCell, { color: colors.muted }]}>Weekly{"\n"}Rate</Text>
      <Text style={[styles.headerCell, styles.notesCell, { color: colors.muted }]}>Notes</Text>
    </View>
  );
}

export function WeighInLogbookTable({ months }: { months: WeighInLogbookMonth[] }) {
  const colors = useColors();

  if (months.length === 0) {
    return (
      <Card style={styles.emptyCard}>
        <MutedText>No weigh-ins logged yet. Add your first entry above.</MutedText>
      </Card>
    );
  }

  return (
    <>
      {months.map((month) => (
        <Card key={month.key} style={styles.monthCard}>
          <Text style={[styles.monthLabel, { color: colors.muted }]}>{month.label}</Text>
          <LogbookHeader />
          {month.rows.map((row, index) => (
            <LogbookRow key={row.date} row={row} showDivider={index > 0} />
          ))}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    paddingVertical: 20,
  },
  monthCard: {
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 10,
  },
  monthLabel: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingBottom: 8,
  },
  headerCell: {
    fontSize: 10,
    lineHeight: 12,
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  cell: {
    justifyContent: "center",
  },
  dateCell: {
    flex: 0.72,
    alignItems: "flex-start",
  },
  valueCell: {
    flex: 0.88,
    alignItems: "center",
  },
  avgCell: {
    flex: 1,
    alignItems: "center",
  },
  rateCell: {
    flex: 1,
    alignItems: "center",
  },
  notesCell: {
    flex: 1.05,
    alignItems: "flex-start",
    paddingLeft: 4,
  },
  dayNumber: {
    fontSize: 18,
    fontWeight: "600",
    lineHeight: 22,
  },
  weekday: {
    fontSize: 11,
    lineHeight: 14,
    marginTop: 1,
  },
  value: {
    fontSize: 16,
    fontWeight: "500",
  },
  notes: {
    fontSize: 11,
    lineHeight: 14,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeGain: {
    backgroundColor: "#fecaca",
  },
  badgeLoss: {
    backgroundColor: "#bbf7d0",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  badgeTextGain: {
    color: "#991b1b",
  },
  badgeTextLoss: {
    color: "#047857",
  },
});
