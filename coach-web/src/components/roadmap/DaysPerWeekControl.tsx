import { useEffect, useState } from "react";

type Props = {
  value: number;
  onChange: (days: number) => void;
};

export function DaysPerWeekControl({ value, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  useEffect(() => {
    setDraft(null);
  }, [value]);

  const displayValue = draft !== null ? draft : String(value);

  const commitDays = (raw: string) => {
    if (raw === "") return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    onChange(Math.min(7, Math.max(0, Math.round(n))));
    setDraft(null);
  };

  return (
    <span className="roadmap-days-control">
      <input
        className="roadmap-days-input we-input"
        inputMode="numeric"
        maxLength={1}
        value={displayValue}
        onChange={(e) => {
          const cleaned = e.target.value.replace(/[^0-9]/g, "").slice(0, 1);
          setDraft(cleaned);
          if (cleaned.length === 1) commitDays(cleaned);
        }}
        onBlur={() => {
          if (draft === null) return;
          if (draft === "") {
            setDraft(null);
            return;
          }
          commitDays(draft);
        }}
      />
      <span className="we-muted roadmap-days-suffix">d/wk</span>
    </span>
  );
}
