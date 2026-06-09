import { jsonError } from "./http.js";

export interface SupplementEntry {
  name: string;
  dosage: string;
  whenToTake: string;
}

export function sanitizeSupplements(items: unknown): SupplementEntry[] {
  if (!Array.isArray(items)) {
    jsonError(400, "supplements must be an array.");
  }
  const out: SupplementEntry[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      jsonError(400, "Each supplement must be an object.");
    }
    const row = item as Record<string, unknown>;
    const name = String(row.name ?? "").trim();
    const dosage = String(row.dosage ?? "").trim();
    const whenToTake = String(row.whenToTake ?? "").trim();
    if (!name && !dosage && !whenToTake) continue;
    if (!name) {
      jsonError(400, "Each supplement needs a name.");
    }
    out.push({
      name: name.slice(0, 120),
      dosage: dosage.slice(0, 80),
      whenToTake: whenToTake.slice(0, 120),
    });
  }
  return out;
}
