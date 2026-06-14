import { query } from "../db.js";
import { jsonError } from "../lib/http.js";
import { fetchMemberCoachingStatus } from "./coaching-access.js";

export interface CoachResource {
  id: string;
  title: string;
  description: string | null;
  url: string;
  kind: "link" | "document";
}

const RESOURCE_ID = /^res_[a-z0-9]{8,20}$/;

function sanitizeResources(raw: unknown): CoachResource[] {
  if (!Array.isArray(raw)) return [];
  const out: CoachResource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const id = String(row.id ?? "").trim();
    if (!RESOURCE_ID.test(id)) continue;
    const title = String(row.title ?? "").trim().slice(0, 120);
    const url = String(row.url ?? "").trim().slice(0, 500);
    if (!title || !url) continue;
    const kind = row.kind === "document" ? "document" : "link";
    const description =
      row.description == null ? null : String(row.description).trim().slice(0, 400) || null;
    out.push({ id, title, description, url, kind });
  }
  return out;
}

export async function listClientCoachResources(userId: string): Promise<{
  coachName: string;
  resources: CoachResource[];
}> {
  const coaching = await fetchMemberCoachingStatus(userId);
  if (!coaching.isCoached || !coaching.coachId) {
    return { coachName: coaching.coachDisplayName ?? "Your coach", resources: [] };
  }

  const res = await query<{ resources_json: unknown; display_name: string | null }>(
    `SELECT cr.resources_json, u.display_name
     FROM coach_resources cr
     JOIN users u ON u.id = cr.coach_id
     WHERE cr.coach_id = $1
     LIMIT 1`,
    [coaching.coachId]
  );

  const resources = sanitizeResources(res.rows[0]?.resources_json);
  return {
    coachName: coaching.coachDisplayName ?? res.rows[0]?.display_name ?? "Your coach",
    resources,
  };
}

export async function getCoachResources(coachId: string): Promise<CoachResource[]> {
  const res = await query<{ resources_json: unknown }>(
    "SELECT resources_json FROM coach_resources WHERE coach_id = $1 LIMIT 1",
    [coachId]
  );
  return sanitizeResources(res.rows[0]?.resources_json);
}

export async function saveCoachResources(coachId: string, raw: unknown): Promise<CoachResource[]> {
  const resources = sanitizeResources(raw);
  if (!Array.isArray(raw)) {
    jsonError(400, "resources must be an array.");
  }
  await query(
    `INSERT INTO coach_resources (coach_id, resources_json, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (coach_id) DO UPDATE SET
       resources_json = EXCLUDED.resources_json,
       updated_at = NOW()`,
    [coachId, JSON.stringify(resources)]
  );
  return resources;
}
