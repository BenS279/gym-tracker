export interface CardioTargets {
  stepsTarget: number;
  cardioCalories: number;
  cardioSessions: number;
}

export function formatStepsTarget(steps: number): string {
  if (!Number.isFinite(steps)) return "—";
  const n = Math.round(steps);
  if (n >= 1000 && n % 1000 === 0) return `${n / 1000}K`;
  return n.toLocaleString("en-GB");
}

export function formatCardioTargetLabel(targets: CardioTargets): string {
  const cal = Math.round(targets.cardioCalories);
  const sessions = Math.round(targets.cardioSessions);
  return `${cal} cal × ${sessions}/wk`;
}
