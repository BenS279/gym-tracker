export function isValidDateIso(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function mondayOnOrBefore(dateIso: string): string {
  const dt = new Date(`${dateIso}T12:00:00`);
  const day = dt.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  dt.setUTCDate(dt.getUTCDate() - diff);
  return dt.toISOString().slice(0, 10);
}

export function effectiveTodayIso(devDateHeader: string | undefined): string {
  const header = (devDateHeader ?? "").trim();
  if (isValidDateIso(header)) {
    return header;
  }
  return new Date().toISOString().slice(0, 10);
}

export function weekStartForDate(
  roadmapStartDate: string,
  dateIso: string
): string {
  const start = mondayOnOrBefore(roadmapStartDate);
  const startMs = Date.parse(`${start}T12:00:00`);
  const dateMs = Date.parse(`${dateIso}T12:00:00`);
  if (dateMs < startMs) {
    return start;
  }
  const days = Math.floor((dateMs - startMs) / 86400000);
  const weekIndex = Math.floor(days / 7);
  const weekStart = new Date(startMs);
  weekStart.setUTCDate(weekStart.getUTCDate() + weekIndex * 7);
  return weekStart.toISOString().slice(0, 10);
}
