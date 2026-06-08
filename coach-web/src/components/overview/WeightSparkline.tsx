interface WeightPoint {
  date: string;
  weightKg: number;
}

interface WeightSparklineProps {
  points: WeightPoint[];
}

export function WeightSparkline({ points }: WeightSparklineProps) {
  if (points.length === 0) {
    return <p className="muted" style={{ fontSize: "0.8125rem", margin: 0 }}>No weight logged yet.</p>;
  }

  const weights = points.map((p) => p.weightKg);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const range = max - min || 1;
  const latest = points[points.length - 1];

  return (
    <div>
      <div className="sparkline" aria-hidden>
        {points.map((p) => {
          const pct = ((p.weightKg - min) / range) * 100;
          const height = Math.max(12, Math.round(12 + (pct / 100) * 88));
          return (
            <span
              key={p.date}
              style={{ height: `${height}%` }}
              title={`${p.date}: ${p.weightKg} kg`}
            />
          );
        })}
      </div>
      <p className="muted" style={{ fontSize: "0.75rem", margin: "0.35rem 0 0" }}>
        Latest: <strong style={{ color: "var(--text)" }}>{latest.weightKg} kg</strong>
        {points.length > 1 ? (
          <>
            {" "}
            · {points.length} entries
          </>
        ) : null}
      </p>
    </div>
  );
}
