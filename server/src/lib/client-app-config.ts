import { jsonError } from "./http.js";
import { assertSafePlainText } from "./input-security.js";
import { validatePhotoDataUrl } from "./photo-validation.js";
import { normalizeHex } from "./theme-utils.js";

export type ClientAppLayout = "standard" | "compact" | "minimal" | "minimal_compact";
export type ClientAppModuleLayout = "inherit" | "standard" | "compact" | "minimal";
export type ClientAppModuleSize = "inherit" | "half" | "compact" | "large";
export type ClientAppWidgetDisplay = "full" | "button" | "minimal";
export type ClientAppWeeklyButtonVisibility = "always" | "check_in_day";
export type ClientAppModuleKind = "nav" | "widget";
export type ClientAppModuleKey =
  | "home"
  | "profile"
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
  | "challenges"
  | "ped_tracker";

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
  /** When set, module appears in the bottom tab bar instead of the home screen. */
  tabBarOrder: number | null;
  /** When set, module renders inside another home module (weekly check-in inside daily check-in). */
  nestedIn: ClientAppModuleKey | null;
  /** Overrides the home screen default layout for this module. */
  moduleLayout: ClientAppModuleLayout;
  moduleSize: ClientAppModuleSize;
  /** Full card widget or simple CTA button (check-in modules only). */
  widgetDisplay: ClientAppWidgetDisplay;
  /** When weekly check-in is nested in daily — always show its button or only on check-in days. */
  weeklyButtonVisibility?: ClientAppWeeklyButtonVisibility;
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
  titleColor: string;
  buttonTextColor: string;
}

export interface ClientAppLogin {
  title: string;
  subtitle: string;
}

export type HeaderElementKey = "logo" | "title" | "notifications" | "settings";

export type HeaderElementAlign = "start" | "center" | "end";

export interface HeaderElement {
  key: HeaderElementKey;
  enabled: boolean;
  order: number;
  align: HeaderElementAlign;
  rowGroup: string | null;
  moduleSize: ClientAppModuleSize;
}

export interface ClientAppHeader {
  title: string;
  elements: HeaderElement[];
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
  header: ClientAppHeader;
  login: ClientAppLogin;
}

const TAB_BAR_MAX = 5;

const LEGACY_TAB_MODULE_KEYS: Record<string, ClientAppModuleKey> = {
  home: "home",
  progress: "progress",
  profile: "profile",
};

const MODULE_KEYS = new Set<ClientAppModuleKey>([
  "home",
  "profile",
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
  "ped_tracker",
]);

const LOGO_MAX_CHARS = 280_000;

const WIDGET_MODULE_KEYS = new Set<ClientAppModuleKey>([
  "daily_checkin",
  "weekly_check_in",
  "daily_water_intake",
]);

const MODULE_DEFAULTS: Record<
  ClientAppModuleKey,
  Omit<ClientAppModule, "key" | "order" | "nestedIn" | "moduleLayout" | "moduleSize" | "widgetDisplay">
> = {
  home: {
    enabled: true,
    kind: "nav",
    label: "Home",
    subtitle: "Your dashboard.",
    icon: "home-outline",
    iconColor: "violet",
    sectionId: "routine",
    rowGroup: null,
    tabBarOrder: 0,
  },
  profile: {
    enabled: true,
    kind: "nav",
    label: "Profile",
    subtitle: "Account and settings.",
    icon: "person-outline",
    iconColor: "violet",
    sectionId: "routine",
    rowGroup: null,
    tabBarOrder: 2,
  },
  daily_checkin: {
    enabled: true,
    kind: "widget",
    label: "Daily Check-in",
    subtitle: "Your streak and daily check-in.",
    icon: "checkbox-outline",
    iconColor: "violet",
    sectionId: "routine",
    rowGroup: null,
    tabBarOrder: null,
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
    tabBarOrder: null,
  },
  daily_water_intake: {
    enabled: false,
    kind: "widget",
    label: "Water Intake",
    subtitle: "Track water intake today (0–4.5L).",
    icon: "water-outline",
    iconColor: "blue",
    sectionId: "routine",
    rowGroup: null,
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
  },
  progress: {
    enabled: true,
    kind: "nav",
    label: "Progress",
    subtitle: "Review trends and milestones.",
    icon: "stats-chart-outline",
    iconColor: "blue",
    sectionId: "weekly",
    rowGroup: null,
    tabBarOrder: 1,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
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
    tabBarOrder: null,
  },
  ped_tracker: {
    enabled: false,
    kind: "nav",
    label: "PED Tracker",
    subtitle: "Log bloodwork and plan compound cycles.",
    icon: "flask-outline",
    iconColor: "violet",
    sectionId: "weekly",
    rowGroup: null,
    tabBarOrder: null,
  },
};

function defaultModules(): ClientAppModule[] {
  return (Object.keys(MODULE_DEFAULTS) as ClientAppModuleKey[]).map((key, index) => ({
    key,
    order: index,
    ...MODULE_DEFAULTS[key],
    nestedIn: null,
    moduleLayout: "inherit",
    moduleSize: "inherit",
    widgetDisplay: "full",
    weeklyButtonVisibility: key === "daily_checkin" ? "always" : undefined,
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
      titleColor: "",
      buttonTextColor: "",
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
    header: {
      title: "",
      elements: [
        {
          key: "logo",
          enabled: true,
          order: 0,
          align: "start",
          rowGroup: null,
          moduleSize: "inherit",
        },
        {
          key: "title",
          enabled: false,
          order: 1,
          align: "start",
          rowGroup: null,
          moduleSize: "inherit",
        },
        {
          key: "notifications",
          enabled: true,
          order: 2,
          align: "end",
          rowGroup: null,
          moduleSize: "inherit",
        },
        {
          key: "settings",
          enabled: true,
          order: 3,
          align: "end",
          rowGroup: null,
          moduleSize: "inherit",
        },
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

function sanitizeHeaderElementAlign(raw: unknown): HeaderElementAlign {
  if (raw === "center" || raw === "end") return raw;
  return "start";
}

function sanitizeHeaderElementKey(raw: unknown): HeaderElementKey | null {
  if (raw === "logo" || raw === "title" || raw === "notifications" || raw === "settings") {
    return raw;
  }
  return null;
}

function normalizeHeaderAligns(elements: HeaderElement[]): HeaderElement[] {
  const enabled = [...elements]
    .filter((el) => el.enabled)
    .sort((a, b) => a.order - b.order);
  return elements.map((el) => {
    if (!el.enabled) return el;
    const idx = enabled.findIndex((item) => item.key === el.key);
    if (idx < 0) return el;
    const count = enabled.length;
    let align: HeaderElementAlign = "start";
    if (count === 1) align = "center";
    else if (idx === 0) align = "start";
    else if (idx === count - 1) align = "end";
    else align = "center";
    return { ...el, align };
  });
}

function normalizeHeaderRowGroups(elements: HeaderElement[]): HeaderElement[] {
  const byGroup = new Map<string, HeaderElement[]>();
  for (const el of elements) {
    if (!el.rowGroup) continue;
    const list = byGroup.get(el.rowGroup) ?? [];
    list.push(el);
    byGroup.set(el.rowGroup, list);
  }

  const stripKeys = new Set<HeaderElementKey>();
  for (const group of byGroup.values()) {
    const validPair = group.length === 2;
    if (!validPair) {
      for (const el of group) stripKeys.add(el.key);
    }
  }

  return elements.map((el) =>
    stripKeys.has(el.key) ? { ...el, rowGroup: null, moduleSize: "inherit" } : el
  );
}

function defaultHeaderElementsFromLegacy(row: Record<string, unknown>): HeaderElement[] {
  const useLogo = row.useLogo === true;
  const showNotifications = row.showNotifications !== false;
  const showSettings = row.showSettings !== false;
  return normalizeHeaderAligns(
    (
      [
        {
          key: "title" as const,
          enabled: !useLogo,
          order: 0,
          align: "start" as const,
          rowGroup: null,
          moduleSize: "inherit" as const,
        },
        {
          key: "logo" as const,
          enabled: useLogo,
          order: useLogo ? 0 : 3,
          align: (useLogo ? "center" : "start") as HeaderElementAlign,
          rowGroup: null,
          moduleSize: "inherit" as const,
        },
        {
          key: "notifications" as const,
          enabled: showNotifications,
          order: 1,
          align: "end" as const,
          rowGroup: null,
          moduleSize: "inherit" as const,
        },
        {
          key: "settings" as const,
          enabled: showSettings,
          order: 2,
          align: "end" as const,
          rowGroup: null,
          moduleSize: "inherit" as const,
        },
      ] satisfies HeaderElement[]
    )
      .sort((a, b) => a.order - b.order)
      .map((el, index) => ({ ...el, order: index }))
  );
}

function sanitizeHeaderElements(
  raw: unknown,
  fallback: HeaderElement[],
  legacyRow: Record<string, unknown>
): HeaderElement[] {
  if (!Array.isArray(raw)) {
    return defaultHeaderElementsFromLegacy(legacyRow);
  }

  const fallbackByKey = new Map(fallback.map((el) => [el.key, el]));
  const keys = new Set<HeaderElementKey>();
  const parsed: HeaderElement[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const key = sanitizeHeaderElementKey(row.key);
    if (!key || keys.has(key)) continue;
    keys.add(key);
    const base = fallbackByKey.get(key);
    parsed.push({
      key,
      enabled: row.enabled === false ? false : row.enabled === true ? true : base?.enabled ?? true,
      order: Number.isFinite(Number(row.order))
        ? Math.max(0, Math.min(8, Math.trunc(Number(row.order))))
        : (base?.order ?? parsed.length),
      align: sanitizeHeaderElementAlign(row.align ?? base?.align),
      rowGroup: sanitizeRowGroup(row.rowGroup, base?.rowGroup ?? null),
      moduleSize: sanitizeModuleSize(row.moduleSize ?? base?.moduleSize),
    });
  }

  for (const key of ["title", "notifications", "settings", "logo"] as HeaderElementKey[]) {
    if (!keys.has(key)) {
      const base = fallbackByKey.get(key);
      if (base) parsed.push(base);
    }
  }

  parsed.sort((a, b) => a.order - b.order);
  return normalizeHeaderRowGroups(parsed).map((el) => ({
    ...el,
    rowGroup: null,
    moduleSize: el.moduleSize === "half" ? "inherit" : el.moduleSize,
  }));
}

function sanitizeHeader(raw: unknown, fallback: ClientAppHeader): ClientAppHeader {
  const row =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const titleRaw = row.title != null ? String(row.title).trim() : "";
  let title = fallback.title;
  if (titleRaw) {
    try {
      title = assertSafePlainText(titleRaw, {
        maxLength: 60,
        allowEmpty: false,
        fieldName: "Header title",
      });
    } catch {
      title = titleRaw.slice(0, 60);
    }
  } else if (row.title != null) {
    title = "";
  }

  return {
    title,
    elements: sanitizeHeaderElements(row.elements, fallback.elements, row),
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
    if (!mod.rowGroup) continue;
    const list = byGroup.get(mod.rowGroup) ?? [];
    list.push(mod);
    byGroup.set(mod.rowGroup, list);
  }

  const stripKeys = new Set<string>();
  for (const group of byGroup.values()) {
    const validPair =
      group.length === 2 &&
      group[0].sectionId === group[1].sectionId &&
      group[0].tabBarOrder == null &&
      group[1].tabBarOrder == null &&
      !group[0].nestedIn &&
      !group[1].nestedIn;
    if (!validPair) {
      for (const mod of group) stripKeys.add(mod.key);
    }
  }

  return modules.map((mod) =>
    stripKeys.has(mod.key) ? { ...mod, rowGroup: null } : mod
  );
}

function repairModuleSections(
  modules: ClientAppModule[],
  sections: ClientAppSection[]
): ClientAppModule[] {
  const sectionIds = new Set(sections.map((section) => section.id));
  const fallbackSectionId = sections[0]?.id ?? "routine";
  return modules.map((mod) => ({
    ...mod,
    sectionId: sectionIds.has(mod.sectionId) ? mod.sectionId : fallbackSectionId,
  }));
}

function sanitizeModuleLayout(raw: unknown): ClientAppModuleLayout {
  if (
    raw === "standard" ||
    raw === "compact" ||
    raw === "minimal" ||
    raw === "inherit"
  ) {
    return raw;
  }
  return "inherit";
}

function sanitizeModuleSize(raw: unknown): ClientAppModuleSize {
  if (raw === "half" || raw === "compact" || raw === "large" || raw === "inherit") {
    return raw;
  }
  return "inherit";
}

function sanitizeWeeklyButtonVisibility(
  key: ClientAppModuleKey,
  raw: unknown,
  fallback: ClientAppWeeklyButtonVisibility = "always"
): ClientAppWeeklyButtonVisibility | undefined {
  if (key !== "daily_checkin") return undefined;
  if (raw === "check_in_day") return "check_in_day";
  if (raw === "always") return "always";
  return fallback;
}

function sanitizeWidgetDisplay(
  key: ClientAppModuleKey,
  raw: unknown
): ClientAppWidgetDisplay {
  if (key !== "daily_checkin" && key !== "weekly_check_in") return "full";
  if (raw === "button" || raw === "minimal") return raw;
  return "full";
}

function sanitizeNestedIn(
  key: ClientAppModuleKey,
  raw: unknown
): ClientAppModuleKey | null {
  if (key !== "weekly_check_in") return null;
  return raw === "daily_checkin" ? "daily_checkin" : null;
}

function normalizeNestedModules(modules: ClientAppModule[]): ClientAppModule[] {
  const daily = modules.find((m) => m.key === "daily_checkin" && m.enabled);
  return modules.map((mod) => {
    let nestedIn = mod.nestedIn;
    if (nestedIn === "daily_checkin") {
      if (mod.key !== "weekly_check_in" || !daily) {
        nestedIn = null;
      } else {
        const widgetDisplay =
          mod.widgetDisplay === "button" ? "button" : ("minimal" as const);
        return {
          ...mod,
          nestedIn,
          enabled: true,
          sectionId: daily.sectionId,
          tabBarOrder: null,
          rowGroup: null,
          kind: "widget",
          widgetDisplay,
        };
      }
    }
    if (mod.key !== "weekly_check_in" && nestedIn) {
      nestedIn = null;
    }
    return nestedIn === mod.nestedIn ? mod : { ...mod, nestedIn };
  });
}

function sanitizeModule(raw: unknown, fallback: ClientAppModule): ClientAppModule {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const row = raw as Record<string, unknown>;
  const key = String(row.key ?? fallback.key) as ClientAppModuleKey;
  if (!MODULE_KEYS.has(key)) return fallback;
  const base = MODULE_DEFAULTS[key];
  const kind: ClientAppModuleKind = WIDGET_MODULE_KEYS.has(key)
    ? "widget"
    : row.kind === "widget" || base.kind === "widget"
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
    rowGroup: sanitizeRowGroup(row.rowGroup, fallback.rowGroup),
    tabBarOrder:
      kind === "widget"
        ? null
        : sanitizeTabBarOrder(row.tabBarOrder, base.tabBarOrder ?? null),
    nestedIn: sanitizeNestedIn(key, row.nestedIn),
    moduleLayout: sanitizeModuleLayout(row.moduleLayout ?? fallback.moduleLayout),
    moduleSize: sanitizeModuleSize(row.moduleSize ?? fallback.moduleSize),
    widgetDisplay: sanitizeWidgetDisplay(
      key,
      row.widgetDisplay ?? fallback.widgetDisplay
    ),
    weeklyButtonVisibility: sanitizeWeeklyButtonVisibility(
      key,
      row.weeklyButtonVisibility,
      fallback.weeklyButtonVisibility ?? "always"
    ),
  };
}

function sanitizeTabBarOrder(raw: unknown, fallback: number | null): number | null {
  if (raw === undefined) return fallback;
  if (raw === null || raw === "") return null;
  if (!Number.isFinite(Number(raw))) return fallback;
  return Math.max(0, Math.min(TAB_BAR_MAX - 1, Math.trunc(Number(raw))));
}

function tabBarModulesFromList(modules: ClientAppModule[]): ClientAppModule[] {
  return modules
    .filter((m) => m.enabled && m.kind === "nav" && m.tabBarOrder != null)
    .sort((a, b) => (a.tabBarOrder ?? 0) - (b.tabBarOrder ?? 0));
}

function normalizeTabBarOrders(modules: ClientAppModule[]): ClientAppModule[] {
  const tabs = tabBarModulesFromList(modules);
  const orderMap = new Map(tabs.map((m, index) => [m.key, index]));
  return modules.map((m) => {
    if (m.tabBarOrder == null) return m;
    const next = orderMap.get(m.key);
    if (next == null) return { ...m, tabBarOrder: null };
    return { ...m, tabBarOrder: next };
  });
}

function migrateLegacyNavigationTabs(
  modules: ClientAppModule[],
  tabs: ClientAppNavigationTab[]
): ClientAppModule[] {
  if (modules.some((m) => m.tabBarOrder != null)) {
    return normalizeTabBarOrders(modules);
  }

  let patched = [...modules];
  for (const tab of [...tabs].sort((a, b) => a.order - b.order)) {
    const moduleKey = LEGACY_TAB_MODULE_KEYS[tab.key];
    if (!moduleKey || tab.enabled === false) continue;
    patched = patched.map((m) =>
      m.key === moduleKey
        ? { ...m, enabled: true, tabBarOrder: tab.order, rowGroup: null }
        : m
    );
  }
  return normalizeTabBarOrders(patched);
}

function deriveNavigationTabs(modules: ClientAppModule[]): ClientAppNavigationTab[] {
  const reverseKey: Partial<Record<ClientAppModuleKey, string>> = {
    home: "home",
    progress: "progress",
    profile: "profile",
  };
  return tabBarModulesFromList(modules)
    .filter((m) => reverseKey[m.key])
    .map((m) => ({
      key: reverseKey[m.key]!,
      enabled: true,
      label: m.label,
      order: m.tabBarOrder ?? 0,
    }));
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
  const titleRaw = themeRaw.titleColor != null ? String(themeRaw.titleColor).trim() : "";
  const buttonTextRaw =
    themeRaw.buttonTextColor != null ? String(themeRaw.buttonTextColor).trim() : "";
  const backgroundColor = normalizeHex(backgroundRaw);
  const buttonColor = normalizeHex(buttonRaw);
  const titleColor = normalizeHex(titleRaw);
  const buttonTextColor = normalizeHex(buttonTextRaw);
  if (backgroundRaw && !backgroundColor) {
    jsonError(400, "backgroundColor must be a valid hex colour.");
  }
  if (buttonRaw && !buttonColor) {
    jsonError(400, "buttonColor must be a valid hex colour.");
  }
  if (titleRaw && !titleColor) {
    jsonError(400, "titleColor must be a valid hex colour.");
  }
  if (buttonTextRaw && !buttonTextColor) {
    jsonError(400, "buttonTextColor must be a valid hex colour.");
  }

  const layout =
    body.layout === "compact" ||
    body.layout === "minimal" ||
    body.layout === "minimal_compact"
      ? body.layout
      : "standard";

  const sections = Array.isArray(body.sections)
    ? body.sections
        .map((section, index) => {
          if (!section || typeof section !== "object" || Array.isArray(section)) return null;
          const row = section as Record<string, unknown>;
          const id = String(row.id ?? `section-${index}`).trim().slice(0, 32);
          const title = String(row.title ?? "").trim().slice(0, 60);
          if (!id) return null;
          return { id, title };
        })
        .filter((s): s is ClientAppSection => Boolean(s))
    : defaults.sections;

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
  const repairedModules = repairModuleSections(normalizedModules, sections);
  const migratedModules = migrateLegacyNavigationTabs(repairedModules, tabs);
  const tabBarNormalized = normalizeTabBarOrders(migratedModules);
  const finalModules = normalizeNestedModules(tabBarNormalized);
  const derivedTabs = deriveNavigationTabs(finalModules);

  const loginRaw =
    body.login && typeof body.login === "object" && !Array.isArray(body.login)
      ? (body.login as Record<string, unknown>)
      : {};
  const headerRaw =
    body.header && typeof body.header === "object" && !Array.isArray(body.header)
      ? (body.header as Record<string, unknown>)
      : {};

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
      titleColor,
      buttonTextColor,
    },
    layout,
    sections: sections.length ? sections : defaults.sections,
    modules: finalModules,
    navigation: { tabs: derivedTabs },
    header: sanitizeHeader(headerRaw, defaults.header),
    login: {
      title: safeConfigText(loginRaw.title, defaults.login.title, 60),
      subtitle: safeConfigText(loginRaw.subtitle, defaults.login.subtitle, 120),
    },
  };
}
