import type { AuthUser } from "./authTypes";
import { DEFAULT_FIELDS } from "./dailyFormConfig";
import { defaultRoadmap } from "./coachingRoadmap";
import { readCoachPreviewConfig } from "./coachPreview";

export const COACH_PREVIEW_DEMO_USER: AuthUser = {
  id: "preview-demo-client",
  username: "demo.client",
  displayName: "Demo Client",
  role: "user",
  mustResetPassword: false,
  coaching: {
    isCoached: true,
    coachManagesPlans: true,
    coachDisplayName: "Your Coach",
  },
};

type JsonRecord = Record<string, unknown>;

const demoDailyEntries = new Map<string, JsonRecord>();
const demoNutritionLogEntries = new Map<string, JsonRecord>();
const demoWeeklyEntries = new Map<string, JsonRecord>();
let demoInitialized = false;

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function initDemoData(): void {
  if (demoInitialized) return;
  demoInitialized = true;
  const today = todayISO();
  for (let i = 1; i <= 4; i++) {
    const date = daysAgoISO(i);
    demoDailyEntries.set(date, {
      date,
      weightKg: 82.5 - i * 0.1,
      steps: 8500 + i * 200,
      cardioCalories: i % 2 === 0 ? 280 : null,
      trainedToday: i % 2 === 1,
      dailyEnergy: 7,
      submittedAt: `${date}T08:30:00.000Z`,
    });
  }
  demoDailyEntries.set(today, {
    date: today,
    weightKg: null,
    steps: null,
    cardioCalories: null,
    trainedToday: null,
    dailyEnergy: null,
    submittedAt: null,
  });
}

function parsePath(path: string): { pathname: string; search: URLSearchParams } {
  const url = path.startsWith("http")
    ? new URL(path)
    : new URL(path, "http://preview.local");
  return { pathname: url.pathname, search: url.searchParams };
}

function dailyLogList(): { entries: JsonRecord[] } {
  initDemoData();
  return {
    entries: Array.from(demoDailyEntries.values()).sort((a, b) =>
      String(a.date).localeCompare(String(b.date))
    ),
  };
}

function dailyLogForDate(date: string): { entry: JsonRecord | null } {
  initDemoData();
  return { entry: demoDailyEntries.get(date) ?? null };
}

function demoSupplements() {
  return {
    supplements: [
      { name: "Creatine", dosage: "5g", whenToTake: "Daily" },
      { name: "Vitamin D", dosage: "2000 IU", whenToTake: "Morning" },
    ],
  };
}

function demoWorkoutPrograms() {
  return {
    programs: [
      {
        id: 1,
        name: "Upper / Lower Split",
        description: "Sample program for preview",
        isActive: true,
        dayCount: 4,
      },
    ],
  };
}

function demoWorkoutPreferences() {
  return {
    preferences: {
      weightUnit: "kg",
      bodyweightUnit: "kg",
      activeProgramId: 1,
      defaultRestSeconds: 90,
    },
    activeProgram: { id: 1, name: "Upper / Lower Split" },
  };
}

function demoCardioTargets() {
  return {
    targets: {
      stepsTarget: 10000,
      cardioCalories: 300,
      cardioSessions: 3,
    },
  };
}

function demoClientAppConfig() {
  const preview = readCoachPreviewConfig();
  return {
    coached: Boolean(preview),
    config: preview,
  };
}

function demoTheme() {
  const preview = readCoachPreviewConfig();
  return { theme: preview?.theme ?? { mode: "light" } };
}

function handleGet(pathname: string, search: URLSearchParams): unknown {
  if (pathname === "/auth/me") {
    return { user: COACH_PREVIEW_DEMO_USER };
  }
  if (pathname === "/daily-log.php") {
    const date = search.get("date");
    if (date) return dailyLogForDate(date);
    return dailyLogList();
  }
  if (pathname === "/daily-nutrition-log.php") {
    const date = search.get("date");
    if (date) {
      return { entry: demoNutritionLogEntries.get(date) ?? null };
    }
    return {
      entries: Array.from(demoNutritionLogEntries.values()).sort((a, b) =>
        String(a.date).localeCompare(String(b.date))
      ),
    };
  }
  if (pathname === "/check-in-form.php") {
    return { fields: DEFAULT_FIELDS };
  }
  if (pathname === "/weekly-check-in-form.php") {
    return {
      fields: [
        {
          key: "avgWeight",
          type: "number",
          label: "Average weight (kg)",
          placeholder: "e.g. 82.5",
          enabled: true,
          showAvg: false,
          avgFormat: "none",
          order: 0,
        },
        {
          key: "weeklyEnergy",
          type: "scale",
          label: "Weekly energy (1–10)",
          placeholder: "Tap a number below",
          enabled: true,
          showAvg: false,
          avgFormat: "none",
          order: 1,
        },
        {
          key: "wins",
          type: "textarea",
          label: "Wins this week",
          placeholder: "What went well?",
          enabled: true,
          showAvg: false,
          avgFormat: "none",
          order: 2,
        },
      ],
      weeklyCheckInDay: 1,
    };
  }
  if (pathname === "/weekly-check-in.php") {
    const week = search.get("week") ?? "";
    return { entry: demoWeeklyEntries.get(week) ?? null };
  }
  if (pathname === "/supplements.php") return demoSupplements();
  if (pathname === "/workout-programs.php") return demoWorkoutPrograms();
  if (pathname === "/workout-preferences.php") return demoWorkoutPreferences();
  if (pathname === "/workout-sessions.php") {
    if (search.get("active") === "1") return { session: null };
    return { sessions: [] };
  }
  if (pathname === "/exercises.php") return { exercises: [] };
  if (pathname === "/coaching-roadmap.php") return { roadmap: defaultRoadmap() };
  if (pathname === "/cardio-targets.php") return demoCardioTargets();
  if (pathname === "/ingredients.php") return { ingredients: [] };
  if (pathname === "/training-day-meals.php" || pathname === "/rest-day-meals.php") {
    return { meals: [] };
  }
  if (pathname === "/meal-templates.php") return { templates: [] };
  if (pathname === "/client-app-config.php") return demoClientAppConfig();
  if (pathname === "/theme.php") return demoTheme();
  if (pathname === "/messages.php") {
    return {
      coachName: "Your Coach",
      messages: [
        {
          id: 1,
          body: "Welcome! Message me here anytime.",
          createdAt: new Date().toISOString(),
          isMine: false,
        },
      ],
    };
  }
  if (pathname === "/body-measurements.php") {
    const date = search.get("date");
    if (date) return { entry: null };
    return { entries: [] };
  }
  if (pathname === "/coach-resources.php") {
    return {
      coachName: "Your Coach",
      resources: [
        {
          id: "res_demo001",
          title: "Getting started guide",
          description: "Overview of your coaching plan",
          url: "https://example.com/guide",
          kind: "link",
        },
      ],
    };
  }
  if (pathname === "/challenges.php") {
    return {
      coachName: "Your Coach",
      challenges: [
        {
          id: 1,
          title: "7-day check-in streak",
          description: "Check in every day this week.",
          goalType: "check_ins",
          goalTarget: 7,
          startDate: daysAgoISO(2),
          endDate: daysAgoISO(-5),
          enrolled: false,
          progress: 0,
          completed: false,
        },
      ],
    };
  }
  if (pathname === "/clear-data.php/preview") {
    return { preview: { dailyLogs: 4, weeklyCheckIns: 0, workouts: 0 } };
  }
  return {};
}

function handleMutation(
  method: string,
  pathname: string,
  search: URLSearchParams,
  body: unknown
): unknown {
  if (pathname === "/daily-log.php" && method === "POST") {
    const date = search.get("date") ?? todayISO();
    const payload =
      body && typeof body === "object" ? (body as JsonRecord) : ({} as JsonRecord);
    const entry = { ...payload, date, submittedAt: new Date().toISOString() };
    demoDailyEntries.set(date, entry);
    return { ok: true };
  }
  if (pathname === "/daily-nutrition-log.php" && method === "POST") {
    const date = search.get("date") ?? todayISO();
    const payload =
      body && typeof body === "object" ? (body as JsonRecord) : ({} as JsonRecord);
    const entry = {
      ...payload,
      date,
      submittedAt: new Date().toISOString().slice(0, 19).replace("T", " "),
    };
    demoNutritionLogEntries.set(date, entry);
    return { entry };
  }
  if (pathname === "/weekly-check-in.php" && method === "POST") {
    const week = search.get("week") ?? "";
    const payload =
      body && typeof body === "object" ? (body as JsonRecord) : ({} as JsonRecord);
    if (week) demoWeeklyEntries.set(week, payload);
    return { ok: true };
  }
  if (pathname === "/theme.php" && method === "POST") {
    return demoTheme();
  }
  if (pathname === "/coaching-roadmap.php") {
    return { roadmap: defaultRoadmap() };
  }
  if (pathname === "/workout-preferences.php") {
    return demoWorkoutPreferences();
  }
  if (pathname === "/supplements.php") {
    return demoSupplements();
  }
  if (pathname === "/ingredients.php") {
    return { ingredients: [] };
  }
  if (pathname === "/messages.php" && method === "POST") {
    const payload =
      body && typeof body === "object" ? (body as JsonRecord) : ({} as JsonRecord);
    return {
      message: {
        id: Date.now(),
        body: String(payload.body ?? ""),
        createdAt: new Date().toISOString(),
        isMine: true,
      },
    };
  }
  if (pathname === "/body-measurements.php" && method === "POST") {
    const date = search.get("date") ?? todayISO();
    return { entry: { date, measurements: body } };
  }
  if (pathname === "/challenges.php" && method === "POST") {
    return handleGet("/challenges.php", search);
  }
  if (pathname.startsWith("/auth/")) {
    return {};
  }
  return { ok: true };
}

export async function coachPreviewApiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const { pathname, search } = parsePath(path);

  if (method === "GET") {
    return handleGet(pathname, search) as T;
  }
  return handleMutation(method, pathname, search, options.body) as T;
}
