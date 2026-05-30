import React, { useMemo, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { ProfileProgress, ProgressPoint } from "../../lib/profileStats";
import {
  bodyweightUnitLabel,
  kgToBodyweightDisplay,
  type BodyweightUnit,
} from "../../lib/units";
import { useColors } from "../../theme/ThemeContext";
import { GhostButton } from "../GhostButton";
import { MutedText } from "../MutedText";

type ProgressMetric = "weight" | "steps" | "workouts";

const METRICS: { id: ProgressMetric; label: string }[] = [
  { id: "weight", label: "Weight" },
  { id: "steps", label: "Steps" },
  { id: "workouts", label: "Workouts" },
];

interface ProfileProgressChartProps {
  progress: ProfileProgress;
  bodyweightUnit?: BodyweightUnit;
}

const CHART_HEIGHT = 180;
const PADDING = { top: 16, right: 12, bottom: 28, left: 36 };

function formatMetricValue(
  metric: ProgressMetric,
  value: number,
  bodyweightUnit: BodyweightUnit
): string {
  if (metric === "weight") {
    const display = kgToBodyweightDisplay(value, bodyweightUnit);
    return display == null ? "—" : `${display} ${bodyweightUnitLabel(bodyweightUnit)}`;
  }
  if (metric === "steps") return Math.round(value).toLocaleString();
  return String(Math.round(value));
}

function buildPath(
  points: { x: number; y: number }[],
  baselineY: number,
  closeArea: boolean
): string {
  if (!points.length) return "";
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i += 1) {
    path += ` L ${points[i].x} ${points[i].y}`;
  }
  if (closeArea) {
    const last = points[points.length - 1];
    const first = points[0];
    path += ` L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`;
  }
  return path;
}

function mapPoints(
  series: ProgressPoint[],
  width: number,
  height: number,
  metric: ProgressMetric
): {
  plotted: { x: number; y: number; raw: ProgressPoint }[];
  min: number;
  max: number;
  hasData: boolean;
} {
  const values = series
    .map((point) => point.value)
    .filter((value): value is number => value != null && Number.isFinite(value));

  if (!values.length) {
    return { plotted: [], min: 0, max: 1, hasData: false };
  }

  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    const pad = metric === "workouts" ? 1 : metric === "weight" ? 0.5 : 500;
    min -= pad;
    max += pad;
  } else {
    const rangePad = (max - min) * 0.12;
    min -= rangePad;
    max += rangePad;
  }

  const innerWidth = width - PADDING.left - PADDING.right;
  const innerHeight = height - PADDING.top - PADDING.bottom;
  const stepX = series.length > 1 ? innerWidth / (series.length - 1) : 0;

  const plotted = series
    .map((point, index) => {
      if (point.value == null || !Number.isFinite(point.value)) return null;
      const x = PADDING.left + stepX * index;
      const ratio = (point.value - min) / (max - min);
      const y = PADDING.top + innerHeight - ratio * innerHeight;
      return { x, y, raw: point };
    })
    .filter((point): point is { x: number; y: number; raw: ProgressPoint } => point != null);

  return { plotted, min, max, hasData: plotted.length > 0 };
}

export function ProfileProgressChart({
  progress,
  bodyweightUnit = "kg",
}: ProfileProgressChartProps) {
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();
  const [metric, setMetric] = useState<ProgressMetric>("weight");
  const chartWidth = Math.min(screenWidth - 64, 520);

  const series = progress[metric];
  const latest = [...series].reverse().find((point) => point.value != null)?.value ?? null;

  const mapped = useMemo(
    () => mapPoints(series, chartWidth, CHART_HEIGHT, metric),
    [series, chartWidth, metric]
  );

  const baselineY = CHART_HEIGHT - PADDING.bottom;
  const linePath = buildPath(mapped.plotted, baselineY, false);
  const areaPath = buildPath(mapped.plotted, baselineY, true);

  return (
    <View style={styles.wrap}>
      <View style={styles.tabs}>
        {METRICS.map((item) => (
          <GhostButton
            key={item.id}
            title={item.label}
            active={metric === item.id}
            onPress={() => setMetric(item.id)}
            style={styles.tab}
          />
        ))}
      </View>

      <View style={styles.summaryRow}>
        <Text style={[styles.summaryValue, { color: colors.text }]}>
          {latest != null ? formatMetricValue(metric, latest, bodyweightUnit) : "—"}
        </Text>
        <MutedText style={styles.summaryHint}>Latest week with data</MutedText>
      </View>

      {mapped.hasData ? (
        <View style={[styles.chartBox, { borderColor: colors.border, backgroundColor: colors.inputBg }]}>
          <Svg width={chartWidth} height={CHART_HEIGHT}>
            <Defs>
              <LinearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={colors.accent} stopOpacity="0.28" />
                <Stop offset="100%" stopColor={colors.accent} stopOpacity="0.02" />
              </LinearGradient>
            </Defs>

            {[0, 0.5, 1].map((ratio) => {
              const y = PADDING.top + (CHART_HEIGHT - PADDING.top - PADDING.bottom) * ratio;
              return (
                <Path
                  key={ratio}
                  d={`M ${PADDING.left} ${y} H ${chartWidth - PADDING.right}`}
                  stroke={colors.border}
                  strokeWidth={1}
                  opacity={0.55}
                />
              );
            })}

            {areaPath ? <Path d={areaPath} fill="url(#progressFill)" /> : null}
            {linePath ? (
              <Path d={linePath} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" />
            ) : null}

            {mapped.plotted.map((point) => (
              <Circle
                key={point.raw.weekStart}
                cx={point.x}
                cy={point.y}
                r={4.5}
                fill={colors.panel}
                stroke={colors.accent}
                strokeWidth={2}
              />
            ))}
          </Svg>

          <View style={[styles.yAxis, { height: CHART_HEIGHT - PADDING.top - PADDING.bottom }]}>
            <Text style={[styles.axisLabel, { color: colors.muted }]}>
              {formatMetricValue(metric, mapped.max, bodyweightUnit)}
            </Text>
            <Text style={[styles.axisLabel, { color: colors.muted }]}>
              {formatMetricValue(metric, mapped.min, bodyweightUnit)}
            </Text>
          </View>

          <View style={[styles.xAxis, { paddingHorizontal: PADDING.left }]}>
            {series.map((point) => (
              <Text key={point.weekStart} style={[styles.xLabel, { color: colors.muted }]}>
                {point.label}
              </Text>
            ))}
          </View>
        </View>
      ) : (
        <View style={[styles.emptyChart, { borderColor: colors.border, backgroundColor: colors.inputBg }]}>
          <MutedText style={styles.emptyText}>
            Log daily check-ins or complete workouts to see your progress chart.
          </MutedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
  },
  tab: {
    flex: 1,
  },
  summaryRow: {
    gap: 2,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  summaryHint: {
    fontSize: 12,
  },
  chartBox: {
    position: "relative",
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
    paddingBottom: 8,
  },
  yAxis: {
    position: "absolute",
    left: 8,
    top: PADDING.top,
    justifyContent: "space-between",
  },
  axisLabel: {
    fontSize: 10,
    fontWeight: "600",
  },
  xAxis: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -4,
    paddingRight: PADDING.right,
  },
  xLabel: {
    flex: 1,
    fontSize: 10,
    textAlign: "center",
  },
  emptyChart: {
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 160,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  emptyText: {
    textAlign: "center",
  },
});
