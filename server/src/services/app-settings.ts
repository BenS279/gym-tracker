import { query } from "../db.js";

export interface BillingSettings {
  /** When true, new coaches start on trial (not complimentary) and trial expiry is enforced. */
  globalEnabled: boolean;
  /** When true and Stripe is configured, coaches can subscribe via checkout. */
  checkoutEnabled: boolean;
  /** Default trial length for new coaches when global billing is on. */
  defaultTrialDays: number;
}

const DEFAULTS: BillingSettings = {
  globalEnabled: false,
  checkoutEnabled: false,
  defaultTrialDays: 30,
};

const KEYS = {
  globalEnabled: "billing.global_enabled",
  checkoutEnabled: "billing.checkout_enabled",
  defaultTrialDays: "billing.default_trial_days",
} as const;

let cached: BillingSettings = { ...DEFAULTS };
let cacheLoaded = false;

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined) return fallback;
  return raw.trim().toLowerCase() === "true";
}

function parseTrialDays(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULTS.defaultTrialDays;
  return Math.min(365, Math.max(0, Math.round(n)));
}

function envFallbackGlobalEnabled(): boolean {
  return process.env.COACH_BILLING_ENABLED === "true";
}

async function tableExists(): Promise<boolean> {
  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = 'app_settings'`
  );
  return Number(res.rows[0]?.c) > 0;
}

async function loadFromDb(): Promise<BillingSettings> {
  if (!(await tableExists())) {
    return {
      ...DEFAULTS,
      globalEnabled: envFallbackGlobalEnabled(),
    };
  }

  const res = await query<{ key: string; value: string }>(
    `SELECT key, value FROM app_settings
     WHERE key = ANY($1::text[])`,
    [Object.values(KEYS)]
  );
  const map = new Map(res.rows.map((r) => [r.key, r.value]));

  return {
    globalEnabled: parseBool(map.get(KEYS.globalEnabled), envFallbackGlobalEnabled()),
    checkoutEnabled: parseBool(map.get(KEYS.checkoutEnabled), false),
    defaultTrialDays: parseTrialDays(map.get(KEYS.defaultTrialDays)),
  };
}

/** Load settings from DB into the in-process cache (call on startup and after admin updates). */
export async function refreshBillingSettingsCache(): Promise<BillingSettings> {
  cached = await loadFromDb();
  cacheLoaded = true;
  return cached;
}

export function getBillingSettingsSync(): BillingSettings {
  if (!cacheLoaded) {
    cached = {
      ...DEFAULTS,
      globalEnabled: envFallbackGlobalEnabled(),
    };
  }
  return cached;
}

export async function getBillingSettings(): Promise<BillingSettings> {
  if (!cacheLoaded) {
    return refreshBillingSettingsCache();
  }
  return cached;
}

export async function updateBillingSettings(
  input: Partial<BillingSettings>
): Promise<BillingSettings> {
  if (!(await tableExists())) {
    throw new Error("App settings are not set up yet. Run database migrations.");
  }

  const current = await getBillingSettings();
  const next: BillingSettings = {
    globalEnabled: input.globalEnabled ?? current.globalEnabled,
    checkoutEnabled: input.checkoutEnabled ?? current.checkoutEnabled,
    defaultTrialDays: input.defaultTrialDays ?? current.defaultTrialDays,
  };

  if (!next.globalEnabled) {
    next.checkoutEnabled = false;
  }

  await query(
    `INSERT INTO app_settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [KEYS.globalEnabled, String(next.globalEnabled)]
  );
  await query(
    `INSERT INTO app_settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [KEYS.checkoutEnabled, String(next.checkoutEnabled)]
  );
  await query(
    `INSERT INTO app_settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [KEYS.defaultTrialDays, String(next.defaultTrialDays)]
  );

  return refreshBillingSettingsCache();
}

export function defaultTrialEndsAt(days: number = getBillingSettingsSync().defaultTrialDays): Date {
  const trialEnds = new Date();
  trialEnds.setUTCDate(trialEnds.getUTCDate() + days);
  return trialEnds;
}
