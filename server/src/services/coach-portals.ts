import { query } from "../db.js";
import {
  normalizePortalSubdomain,
  portalUrlForSubdomain,
  RESERVED_PORTAL_SUBDOMAINS,
} from "../lib/coach-portal-host.js";
import { coachPortalsTableExists } from "../lib/db-schema.js";
import { ensureCoachReferralCode } from "../lib/coach-code.js";
import { jsonError } from "../lib/http.js";

export type CoachPortalStatus = "active" | "disabled";

export interface CoachPortalRecord {
  coachId: string;
  subdomain: string;
  status: CoachPortalStatus;
  portalUrl: string;
}

export interface CoachPortalAvailability {
  subdomain: string;
  available: boolean;
  reason: string | null;
}

export async function getCoachPortal(coachId: string): Promise<CoachPortalRecord | null> {
  if (!(await coachPortalsTableExists())) return null;
  const res = await query<{ subdomain: string; status: CoachPortalStatus }>(
    `SELECT subdomain, status FROM coach_portals WHERE coach_id = $1 LIMIT 1`,
    [coachId]
  );
  const row = res.rows[0];
  if (!row) return null;
  await ensureCoachReferralCode(coachId);
  return {
    coachId,
    subdomain: row.subdomain,
    status: row.status,
    portalUrl: portalUrlForSubdomain(row.subdomain),
  };
}

export async function getCoachPortalBySubdomain(
  subdomain: string
): Promise<CoachPortalRecord | null> {
  if (!(await coachPortalsTableExists())) return null;
  const slug = normalizePortalSubdomain(subdomain);
  if (!slug) return null;
  const res = await query<{ coach_id: string; subdomain: string; status: CoachPortalStatus }>(
    `SELECT coach_id, subdomain, status FROM coach_portals
     WHERE LOWER(subdomain) = LOWER($1) AND status = 'active'
     LIMIT 1`,
    [slug]
  );
  const row = res.rows[0];
  if (!row) return null;
  await ensureCoachReferralCode(row.coach_id);
  return {
    coachId: row.coach_id,
    subdomain: row.subdomain,
    status: row.status,
    portalUrl: portalUrlForSubdomain(row.subdomain),
  };
}

export async function checkCoachPortalAvailability(
  rawSubdomain: string,
  forCoachId?: string
): Promise<CoachPortalAvailability> {
  const subdomain = normalizePortalSubdomain(rawSubdomain);
  if (!subdomain) {
    return {
      subdomain: rawSubdomain.trim().toLowerCase(),
      available: false,
      reason: "Use 3–32 letters, numbers, or hyphens (not at the start or end).",
    };
  }
  if (RESERVED_PORTAL_SUBDOMAINS.has(subdomain)) {
    return { subdomain, available: false, reason: "This subdomain is reserved." };
  }
  if (!(await coachPortalsTableExists())) {
    return { subdomain, available: false, reason: "Portals are not set up yet. Run database migrations." };
  }

  const res = await query<{ coach_id: string }>(
    `SELECT coach_id FROM coach_portals WHERE LOWER(subdomain) = LOWER($1) LIMIT 1`,
    [subdomain]
  );
  const taken = res.rows[0];
  if (taken && taken.coach_id !== forCoachId) {
    return { subdomain, available: false, reason: "This subdomain is already taken." };
  }
  return { subdomain, available: true, reason: null };
}

export async function saveCoachPortal(
  coachId: string,
  rawSubdomain: string
): Promise<CoachPortalRecord> {
  const check = await checkCoachPortalAvailability(rawSubdomain, coachId);
  if (!check.available) {
    jsonError(400, check.reason ?? "Subdomain is not available.");
  }
  if (!(await coachPortalsTableExists())) {
    jsonError(
      503,
      "Client portals are not set up yet. Run: cd server && npm run db:migrate (024_coach_portals.sql)"
    );
  }

  const subdomain = check.subdomain;
  await query(
    `INSERT INTO coach_portals (coach_id, subdomain, status)
     VALUES ($1, $2, 'active')
     ON CONFLICT (coach_id) DO UPDATE SET
       subdomain = EXCLUDED.subdomain,
       status = 'active',
       updated_at = NOW()`,
    [coachId, subdomain]
  );

  await ensureCoachReferralCode(coachId);

  return {
    coachId,
    subdomain,
    status: "active",
    portalUrl: portalUrlForSubdomain(subdomain),
  };
}

export async function deleteCoachPortal(coachId: string): Promise<void> {
  if (!(await coachPortalsTableExists())) return;
  await query(`DELETE FROM coach_portals WHERE coach_id = $1`, [coachId]);
}
