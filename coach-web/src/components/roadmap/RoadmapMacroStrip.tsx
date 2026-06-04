import { MACRO_COLORS, MACRO_ON_COLOR, type MacroColorKey } from "../../lib/roadmap/macroColors";
import type { MacroSnapshot } from "../../lib/roadmap/coachingRoadmap";

type Props = {
  macros: MacroSnapshot | null;
  empty: boolean;
  emptyText: string;
};

export function RoadmapMacroStrip({ macros, empty, emptyText }: Props) {
  if (empty || !macros) {
    return (
      <div className="roadmap-macro-block roadmap-macro-block-empty">
        <span className="we-muted roadmap-macro-empty">{emptyText}</span>
      </div>
    );
  }

  const grams: { key: MacroColorKey; label: string; value: string }[] = [
    { key: "carbs", label: "C", value: String(Math.round(macros.carbs)) },
    { key: "protein", label: "P", value: String(Math.round(macros.protein)) },
    { key: "fat", label: "F", value: String(Math.round(macros.fat)) },
  ];

  return (
    <div className="roadmap-macro-block">
      <div className="roadmap-macro-gram-row">
        {grams.map((item) => (
          <div
            key={item.key}
            className="roadmap-macro-chip"
            style={{ borderLeftColor: MACRO_COLORS[item.key] }}
          >
            <span className="roadmap-macro-chip-label">{item.label}</span>
            <span className="roadmap-macro-chip-value">{item.value}</span>
          </div>
        ))}
      </div>
      <div
        className="roadmap-calorie-bar"
        style={{ backgroundColor: MACRO_COLORS.calories, color: MACRO_ON_COLOR }}
      >
        <span className="roadmap-calorie-label">Cal</span>
        <span className="roadmap-calorie-value">{Math.round(macros.calories)}</span>
      </div>
    </div>
  );
}
