import { jsonError } from "./http.js";
import { assertSafePlainText } from "./input-security.js";
import { validatePhotoDataUrl } from "./photo-validation.js";
import { normalizeHex } from "./theme-utils.js";

export type ClientAppLayout = "standard" | "compact" | "minimal";
export type ClientAppModuleKind = "nav" | "widget";
export type ClientAppModuleKey =
  | "daily_checkin"
  | "weekly_check_in"
  | "daily_water_intake"
  | "daily_calorie_tracker"
  | "workout_programs"
  | "nutrition_plans"
  | "supplements"
  | "weekly_habits"
  | "coaching_roadmap"
  | "cardio_steps"
  | "progress"
  | "messaging"
  | "resources"
  | "body_measurements"
  | "weigh_ins"
  | "challenges";

export interface ClientAppModule {
  key: ClientAppModuleKey;
  enabled: boolean;
  kind: ClientAppModuleKind;
  label: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  sectionId: string;
  order: number;
  /** When two nav modules share a row group they render side by side on the home screen. */
  rowGroup: string | null;
}

export interface ClientAppSection {
  id: string;
  title: string;
}

export interface ClientAppBranding {
  appName: string;
  logoDataUrl: string | null;
  homeScreen: ClientAppHomeScreen;
}

export interface ClientAppHomeScreen {
  /** Short label under the icon when added to the iPhone home screen (max 12 chars). */
  name: string;
  iconDataUrl: string | null;
}

export interface ClientAppTheme {
  mode: "dark" | "light";
  backgroundColor: string;
  buttonColor: string;
}

export interface ClientAppLogin {
  title: string;
  subtitle: string;
}

export interface ClientAppNavigationTab {
  key: string;
  enabled: boolean;
  label: string;
  order: number;
}

export interface CoachClientAppConfig {
  version: 1;
  branding: ClientAppBranding;
  theme: ClientAppTheme;
  layout: ClientAppLayout;
  sections: ClientAppSection[];
  modules: ClientAppModule[];
  navigation: { tabs: ClientAppNavigationTab[] };
  login: ClientAppLogin;
}

const MODULE_KEYS = new Set<ClientAppModuleKey>([
  "daily_checkin",
  "weekly_check_in",
  "daily_water_intake",
  "daily_calorie_tracker",
  "workout_programs",
  "nutrition_plans",
  "supplements",
  "weekly_habits",
  "coaching_roadmap",
  "cardio_steps",
  "progress",
  "messaging",
  "resources",
  "body_measurements",
  "weigh_ins",
  "challenges",
]);

const LOGO_MAX_CHARS = 280_000;

const MODULE_DEFAULTS: Record<
  ClientAppModuleKey,
  Omit<ClientAppModule, "key" | "order">
> = {
  daily_checkin: {
    enabled: true,
    kind: "widget",
    label: "Daily Check-in",
    subtitle: "Your streak and daily check-in.",
    icon: "checkbox-outline",
    iconColor: "violet",
    sectionId: "routine",
    rowGroup: null,
  },
  weekly_check_in: {
    enabled: true,
    kind: "widget",
    label: "Weekly Check-in",
    subtitle: "Submit weekly photos and progress notes.",
    icon: "calendar-outline",
    iconColor: "violet",
    sectionId: "routine",
    rowGroup: null,
  },
  daily_water_intake: {
    enabled: false,
    kind: "widget",
    label: "Water Intake",
    subtitle: "Track glasses of water today.",
    icon: "water-outline",
    iconColor: "blue",
    sectionId: "routine",
    rowGroup: null,
  },
  workout_programs: {
    enabled: true,
    kind: "nav",
    label: "Workout Programs",
    subtitle: "Your default training program.",
    icon: "barbell-outline",
    iconColor: "orange",
    sectionId: "routine",
    rowGroup: null,
  },
  nutrition_plans: {
    enabled: true,
    kind: "nav",
    label: "Nutrition Plans",
    subtitle: "Edit training and rest day meals.",
    icon: "nutrition-outline",
    iconColor: "blue",
    sectionId: "routine",
    rowGroup: null,
  },
  daily_calorie_tracker: {
    enabled: true,
    kind: "nav",
    label: "Daily Calorie Tracker",
    subtitle: "Log food and track calories vs your plan.",
    icon: "restaurant-outline",
    iconColor: "orange",
    sectionId: "routine",
    rowGroup: null,
  },
  supplements: {
    enabled: true,
    kind: "nav",
    label: "Supplements",
    subtitle: "Track what supports your goals.",
    icon: "medkit-outline",
    iconColor: "teal",
    sectionId: "routine",
    rowGroup: null,
  },
  weekly_habits: {
    enabled: true,
    kind: "nav",
    label: "Weekly Habits",
    subtitle: "Track habits that build results.",
    icon: "calendar-outline",
    iconColor: "violet",
    sectionId: "weekly",
    rowGroup: null,
  },
  coaching_roadmap: {
    enabled: true,
    kind: "nav",
    label: "Coaching Roadmap",
    subtitle: "Follow your plan. Stay on track.",
    icon: "flag-outline",
    iconColor: "green",
    sectionId: "weekly",
    rowGroup: null,
  },
  cardio_steps: {
    enabled: true,
    kind: "nav",
    label: "Cardio & Steps",
    subtitle: "Track activity beyond the gym.",
    icon: "heart-outline",
    iconColor: "pink",
    sectionId: "weekly",
    rowGroup: null,
  },
  progress: {
    enabled: false,
    kind: "nav",
    label: "Progress",
    subtitle: "Review trends and milestones.",
    icon: "stats-chart-outline",
    iconColor: "blue",
    sectionId: "weekly",
    rowGroup: null,
  },
  messaging: {
    enabled: false,
    kind: "nav",
    label: "Messaging",
    subtitle: "Chat with your coach.",
    icon: "chatbubble-outline",
    iconColor: "violet",
    sectionId: "weekly",
    rowGroup: null,
  },
  resources: {
    enabled: false,
    kind: "nav",
    label: "Resources",
    subtitle: "Guides and materials from your coach.",
    icon: "folder-outline",
    iconColor: "orange",
    sectionId: "weekly",
    rowGroup: null,
  },
  body_measurements: {
    enabled: false,
    kind: "nav",
    label: "Body Measurements",
    subtitle: "Log measurements over time.",
    icon: "body-outline",
    iconColor: "teal",
    sectionId: "weekly",
    rowGroup: null,
  },
  weigh_ins: {
    enabled: false,
    kind: "nav",
    label: "Weigh-ins",
    subtitle: "Track weight trends.",
    icon: "scale-outline",
    iconColor: "pink",
    sectionId: "weekly",
    rowGroup: null,
  },
  challenges: {
    enabled: false,
    kind: "nav",
    label: "Challenges",
    subtitle: "Join coach challenges.",
    icon: "trophy-outline",
    iconColor: "orange",
    sectionId: "weekly",
    rowGroup: null,
  },
};

function defaultModules(): ClientAppModule[] {
  return (Object.keys(MODULE_DEFAULTS) as ClientAppModuleKey[]).map((key, index) => ({
    key,
    order: index,
    ...MODULE_DEFAULTS[key],
  }));
}

export function defaultCoachClientAppConfig(): CoachClientAppConfig {
  return {
    version: 1,
    branding: {
      appName: "YourPT.app",
      logoDataUrl: null,
      homeScreen: {
        name: "YourPT",
        iconDataUrl: null,
      },
    },
    theme: {
      mode: "dark",
      backgroundColor: "",
      buttonColor: "",
    },
    layout: "standard",
    sections: [
      { id: "routine", title: "Your routine" },
      { id: "weekly", title: "Weekly tracking" },
    ],
    modules: defaultModules(),
    navigation: {
      tabs: [
        { key: "home", enabled: true, label: "Home", order: 0 },
        { key: "progress", enabled: true, label: "Progress", order: 1 },
        { key: "profile", enabled: true, label: "Profile", order: 2 },
      ],
    },
    login: {
      title: "YourPT.app",
      subtitle: "Sign in to continue",
    },
  };
}

function safeConfigText(raw: unknown, fallback: string, maxLength: number): string {
  try {
    return assertSafePlainText(String(raw ?? fallback), {
      maxLength,
      allowEmpty: false,
      fieldName: "Text",
    });
  } catch {
    return fallback;
  }
}

function validateLogo(value: unknown): string | null {
  try {
    return validatePhotoDataUrl(value, LOGO_MAX_CHARS);
  } catch (e) {
    jsonError(400, e instanceof Error ? e.message : "Logo must be a valid image under the size limit.");
  }
}

function defaultHomeScreenName(appName: string): string {
  const trimmed = appName.trim();
  if (!trimmed) return "YourPT";
  if (trimmed.length <= 12) return trimmed;
  const firstWord = trimmed.split(/\s+/)[0] ?? trimmed;
  if (firstWord.length <= 12) return firstWord;
  return trimmed.slice(0, 12);
}

function sanitizeHomeScreen(
  raw: unknown,
  appName: string,
  fallback: ClientAppHomeScreen
): ClientAppHomeScreen {
  const row =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const nameRaw = row.name != null ? String(row.name).trim() : "";
  return {
    name: safeConfigText(nameRaw || defaultHomeScreenName(appName), fallback.name, 12),
    iconDataUrl: validateLogo(row.iconDataUrl),
  };
}

function sanitizeRowGroup(raw: unknown, fallback: string | null): string | null {
  if (raw == null || raw === "") return null;
  const value = String(raw).trim().slice(0, 32);
  if (!/^row-[a-z0-9_-]{4,24}$/.test(value)) return fallback;
  return value;
}

function normalizeModuleRowGroups(modules: ClientAppModule[]): ClientAppModule[] {
  const byGroup = new Map<string, ClientAppModule[]>();
  for (const mod of modules) {
    if (mod.kind === "widget" || !mod.rowGroup) continue;
    const list = byGroup.get(mod.rowGroup) ?? [];
    list.push(mod);
    byGroup.set(mod.rowGroup, list);
  }

  const stripKeys = new Set<string>();
  for (const group of byGroup.values()) {
    if (group.length !== 2 || group[0].sectionId !== group[1].sectionId) {
      for (const mod of group) stripKeys.add(mod.key);
    }
  }

  return modules.map((mod) => {
    if (mod.kind === "widget" && mod.rowGroup) {
      return { ...mod, rowGroup: null };
    }
    if (stripKeys.has(mod.key)) {
      return { ...mod, rowGroup: null };
    }
    return mod;
  });
}

function sanitizeModule(raw: unknown, fallback: ClientAppModule): ClientAppModule {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const row = raw as Record<string, unknown>;
  const key = String(row.key ?? fallback.key) as ClientAppModuleKey;
  if (!MODULE_KEYS.has(key)) return fallback;
  const base = MODULE_DEFAULTS[key];
  const kind: ClientAppModuleKind =
    row.kind === "widget" || base.kind === "widget"
      ? "widget"
      : row.kind === "nav"
        ? "nav"
        : base.kind;
  return {
    key,
    enabled: row.enabled === false ? false : row.enabled === true ? true : base.enabled,
    kind,
    label: safeConfigText(row.label, base.label, 80),
    subtitle: safeConfigText(row.subtitle, base.subtitle, 160),
    icon: String(row.icon ?? base.icon).trim().slice(0, 48) || base.icon,
    iconColor: String(row.iconColor ?? base.iconColor).trim().slice(0, 16) || base.iconColor,
    sectionId: String(row.sectionId ?? base.sectionId).trim().slice(0, 32) || base.sectionId,
    order: Number.isFinite(Number(row.order)) ? Math.trunc(Number(row.order)) : fallback.order,
    rowGroup: kind === "widget" ? null : sanitizeRowGroup(row.rowGroup, base.rowGroup),
  };
}

export function sanitizeCoachClientAppConfig(raw: unknown): CoachClientAppConfig {
  const defaults = defaultCoachClientAppConfig();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return defaults;
  }
  const body = raw as Record<string, unknown>;

  const brandingRaw =
    body.branding && typeof body.branding === "object" && !Array.isArray(body.branding)
      ? (body.branding as Record<string, unknown>)
      : {};
  const themeRaw =
    body.theme && typeof body.theme === "object" && !Array.isArray(body.theme)
      ? (body.theme as Record<string, unknown>)
      : {};

  const backgroundRaw =
    themeRaw.backgroundColor != null ? String(themeRaw.backgroundColor).trim() : "";
  const buttonRaw = themeRaw.buttonColor != null ? String(themeRaw.buttonColor).trim() : "";
  const backgroundColor = normalizeHex(backgroundRaw);
  const buttonColor = normalizeHex(buttonRaw);
  if (backgroundRaw && !backgroundColor) {
    jsonError(400, "backgroundColor must be a valid hex colour.");
  }
  if (buttonRaw && !buttonColor) {
    jsonError(400, "buttonColor must be a valid hex colour.");
  }

  const layout =
    body.layout === "compact" || body.layout === "minimal" ? body.layout : "standard";

  const sections = Array.isArray(body.sections)
    ? body.sections
        .map((section, index) => {
          if (!section || typeof section !== "object" || Array.isArray(section)) return null;
          const row = section as Record<string, unknown>;
          const id = String(row.id ?? `section-${index}`).trim().slice(0, 32);
          const title = String(row.title ?? "Section").trim().slice(0, 60);
          if (!id || !title) return null;
          return { id, title };
        })
        .filter((s): s is ClientAppSection => Boolean(s))
    : defaults.sections;

  const defaultByKey = new Map(defaults.modules.map((m) => [m.key, m]));
  const modules = Array.isArray(body.modules)
    ? body.modules
        .map((mod) => {
          const key = String((mod as { key?: string })?.key ?? "") as ClientAppModuleKey;
          const fallback = defaultByKey.get(key);
          if (!fallback) return null;
          return sanitizeModule(mod, fallback);
        })
        .filter((m): m is ClientAppModule => Boolean(m))
    : defaults.modules;

  const seen = new Set(modules.map((m) => m.key));
  for (const fallback of defaults.modules) {
    if (!seen.has(fallback.key)) modules.push(fallback);
  }
  modules.sort((a, b) => a.order - b.order);
  const normalizedModules = normalizeModuleRowGroups(modules);

  const loginRaw =
    body.login && typeof body.login === "object" && !Array.isArray(body.login)
      ? (body.login as Record<string, unknown>)
      : {};

  const navRaw =
    body.navigation && typeof body.navigation === "object" && !Array.isArray(body.navigation)
      ? (body.navigation as Record<string, unknown>)
      : {};
  const tabs = Array.isArray(navRaw.tabs)
    ? navRaw.tabs
        .map((tab, index) => {
          if (!tab || typeof tab !== "object" || Array.isArray(tab)) return null;
          const row = tab as Record<string, unknown>;
          const key = String(row.key ?? `tab-${index}`).trim().slice(0, 24);
          if (!key) return null;
          return {
            key,
            enabled: row.enabled !== false,
            label: String(row.label ?? key).trim().slice(0, 24) || key,
            order: Number.isFinite(Number(row.order)) ? Math.trunc(Number(row.order)) : index,
          };
        })
        .filter((t): t is ClientAppNavigationTab => Boolean(t))
    : defaults.navigation.tabs;

  const appName = safeConfigText(brandingRaw.appName, defaults.branding.appName, 60);

  return {
    version: 1,
    branding: {
      appName,
      logoDataUrl: validateLogo(brandingRaw.logoDataUrl),
      homeScreen: sanitizeHomeScreen(
        brandingRaw.homeScreen,
        appName,
        defaults.branding.homeScreen
      ),
    },
    theme: {
      mode: themeRaw.mode === "light" ? "light" : "dark",
      backgroundColor,
      buttonColor,
    },
    layout,
    sections: sections.length ? sections : defaults.sections,
    modules: normalizedModules,
    navigation: { tabs: tabs.length ? tabs : defaults.navigation.tabs },
    login: {
      title: safeConfigText(loginRaw.title, defaults.login.title, 60),
      subtitle: safeConfigText(loginRaw.subtitle, defaults.login.subtitle, 120),
    },
  };
}
